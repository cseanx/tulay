#![cfg(test)]

use super::*;
use soroban_sdk::{
    contract, contractimpl, symbol_short,
    testutils::{Address as _, Ledger},
    Address, Env, String,
};

#[contract]
pub struct MockOracle;

#[contractimpl]
impl MockOracle {
    pub fn set_price(env: Env, price: i128, timestamp: u64) {
        env.storage()
            .instance()
            .set(&symbol_short!("price"), &PriceData { price, timestamp });
    }

    pub fn lastprice(env: Env, _asset: OracleAsset) -> Option<PriceData> {
        env.storage().instance().get(&symbol_short!("price"))
    }

    pub fn decimals(_env: Env) -> u32 {
        14
    }

    pub fn resolution(_env: Env) -> u32 {
        300
    }
}

struct TestFixture {
    env: Env,
    admin: Address,
    sender: Address,
    recipient: Address,
    oracle_id: Address,
    bridge_id: Address,
}

fn setup() -> TestFixture {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| li.timestamp = 1_765_200_000);

    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);

    let oracle_id = env.register(MockOracle, ());
    let bridge_id = env.register(TulayBridgeContract, ());

    let bridge = TulayBridgeContractClient::new(&env, &bridge_id);
    bridge.init(
        &admin,
        &oracle_id,
        &OracleAsset::Other(symbol_short!("USDC")),
        &300,
        &100,
    );

    TestFixture {
        env,
        admin,
        sender,
        recipient,
        oracle_id,
        bridge_id,
    }
}

fn set_oracle_price(f: &TestFixture, price: i128, timestamp: u64) {
    let oracle = MockOracleClient::new(&f.env, &f.oracle_id);
    oracle.set_price(&price, &timestamp);
}

#[test]
fn locks_and_records_a_fresh_receipt() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);
    let oracle = MockOracleClient::new(&f.env, &f.oracle_id);

    // Fresh: 100 seconds old against a 300-second staleness window.
    oracle.set_price(&100_000_000_000_000, &1_765_199_900);

    let escrow_id = String::from_str(&f.env, "escrow-pamilya-001");
    let receipt = bridge.lock_and_record(
        &f.sender,
        &f.recipient,
        &escrow_id,
        &3_000_000_000, // 300 USDC
        &symbol_short!("QRPH"),
    );

    assert_eq!(receipt.usdc_amount_stroops, 3_000_000_000);
    assert_eq!(receipt.oracle_price, 100_000_000_000_000);
    assert_eq!(receipt.oracle_decimals, 14);
    assert_eq!(receipt.oracle_timestamp, 1_765_199_900);
    assert_eq!(receipt.recorded_at_ledger_ts, 1_765_200_000);
    assert_eq!(receipt.escrow_id, escrow_id);
    assert_eq!(
        bridge.get_receipt(&String::from_str(&f.env, "escrow-pamilya-001")),
        Some(receipt)
    );
}

#[test]
fn rejects_a_stale_oracle_tick() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);

    // 1000 seconds old against a 300-second window.
    set_oracle_price(&f, 100_000_000_000_000, 1_765_199_000);

    let res = bridge.try_lock_and_record(
        &f.sender,
        &f.recipient,
        &String::from_str(&f.env, "escrow-stale-001"),
        &1_000_000_000,
        &symbol_short!("QRPH"),
    );

    assert_eq!(res, Err(Ok(BridgeError::OraclePriceStale)));
}

#[test]
fn rejects_a_future_oracle_tick() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);

    set_oracle_price(&f, 100_000_000_000_000, 1_765_200_100);

    let res = bridge.try_lock_and_record(
        &f.sender,
        &f.recipient,
        &String::from_str(&f.env, "escrow-future-001"),
        &1_000_000_000,
        &symbol_short!("QRPH"),
    );

    assert_eq!(res, Err(Ok(BridgeError::OraclePriceStale)));
}

#[test]
fn rejects_a_duplicate_escrow_id() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);
    set_oracle_price(&f, 100_000_000_000_000, 1_765_199_900);

    let escrow_id = String::from_str(&f.env, "escrow-duplicate-001");
    bridge.lock_and_record(
        &f.sender,
        &f.recipient,
        &escrow_id,
        &1_000_000_000,
        &symbol_short!("QRPH"),
    );

    let dup = bridge.try_lock_and_record(
        &f.sender,
        &f.recipient,
        &escrow_id,
        &2_000_000_000,
        &symbol_short!("QRPH"),
    );

    assert_eq!(dup, Err(Ok(BridgeError::ReceiptAlreadyRecorded)));
}

#[test]
fn rejects_an_amount_below_the_usd_floor() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);
    set_oracle_price(&f, 100_000_000_000_000, 1_765_199_900);

    // 0.5 USDC = 50 cents, below the 100-cent floor.
    let res = bridge.try_lock_and_record(
        &f.sender,
        &f.recipient,
        &String::from_str(&f.env, "escrow-small-001"),
        &5_000_000,
        &symbol_short!("QRPH"),
    );

    assert_eq!(res, Err(Ok(BridgeError::AmountBelowMinimum)));
}

#[test]
fn rejects_a_non_positive_amount() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);
    set_oracle_price(&f, 100_000_000_000_000, 1_765_199_900);

    let res = bridge.try_lock_and_record(
        &f.sender,
        &f.recipient,
        &String::from_str(&f.env, "escrow-zero-001"),
        &0,
        &symbol_short!("QRPH"),
    );

    assert_eq!(res, Err(Ok(BridgeError::InvalidAmount)));
}

#[test]
#[should_panic]
fn requires_sender_authorization() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);
    set_oracle_price(&f, 100_000_000_000_000, 1_765_199_900);

    // Drop the blanket mock; the sender has not signed this invocation.
    f.env.mock_auths(&[]);

    bridge.lock_and_record(
        &f.sender,
        &f.recipient,
        &String::from_str(&f.env, "escrow-unauthorized-001"),
        &1_000_000_000,
        &symbol_short!("QRPH"),
    );
}

#[test]
fn get_config_returns_the_initialized_values() {
    let f = setup();
    let bridge = TulayBridgeContractClient::new(&f.env, &f.bridge_id);

    let config = bridge.get_config().expect("config should exist");
    assert_eq!(config.admin, f.admin);
    assert_eq!(config.oracle_address, f.oracle_id);
    assert_eq!(config.max_staleness_secs, 300);
    assert_eq!(config.min_usd_cents, 100);
}
