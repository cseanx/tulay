#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, symbol_short, Address,
    Env, String, Symbol,
};

/// Stellar USDC uses 7 decimals: 1 USDC = 10_000_000 stroops.
const STROOPS_PER_USDC: i128 = 10_000_000;

/// One USD cent is 1/100 of a USDC, i.e. 100_000 stroops.
const STROOPS_PER_CENT: i128 = STROOPS_PER_USDC / 100;

/// Keep receipts alive through judging and Demo Day (~30 days).
const RECEIPT_TTL_THRESHOLD: u32 = 17_280; // ~1 day at 5s ledgers
const RECEIPT_TTL_EXTEND_TO: u32 = 518_400; // ~30 days at 5s ledgers

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum BridgeError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    OraclePriceUnavailable = 3,
    OraclePriceStale = 4,
    InvalidAmount = 5,
    AmountBelowMinimum = 6,
    ReceiptAlreadyRecorded = 7,
    InvalidConfig = 8,
}

/// Mirrors the SEP-40 asset union used by Reflector.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum OracleAsset {
    Stellar(Address),
    Other(Symbol),
}

/// Mirrors the SEP-40 `PriceData` shape returned by Reflector.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

/// The subset of SEP-40 that Tuláy needs. Keeping this local avoids pinning the
/// contract to the `sep-40-oracle` crate's older soroban-sdk dependency.
#[contractclient(name = "ReflectorClient")]
pub trait Sep40Oracle {
    fn lastprice(env: Env, asset: OracleAsset) -> Option<PriceData>;
    fn decimals(env: Env) -> u32;
    fn resolution(env: Env) -> u32;
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BridgeConfig {
    pub admin: Address,
    pub oracle_address: Address,
    pub oracle_asset: OracleAsset,
    pub max_staleness_secs: u64,
    pub min_usd_cents: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BridgeReceipt {
    pub escrow_id: String,
    pub sender: Address,
    pub recipient: Address,
    pub usdc_amount_stroops: i128,
    pub oracle_price: i128,
    pub oracle_decimals: u32,
    pub oracle_timestamp: u64,
    pub recorded_at_ledger_ts: u64,
    pub payout_rail: Symbol,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Config,
    Receipt(String),
}

#[contract]
pub struct TulayBridgeContract;

#[contractimpl]
impl TulayBridgeContract {
    /// Initializes the bridge once. The deployer must authorize its own address,
    /// which prevents front-running the initialization.
    pub fn init(
        env: Env,
        admin: Address,
        oracle_address: Address,
        oracle_asset: OracleAsset,
        max_staleness_secs: u64,
        min_usd_cents: i128,
    ) -> Result<(), BridgeError> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(BridgeError::AlreadyInitialized);
        }
        if max_staleness_secs == 0 || min_usd_cents <= 0 {
            return Err(BridgeError::InvalidConfig);
        }

        admin.require_auth();

        let config = BridgeConfig {
            admin,
            oracle_address,
            oracle_asset,
            max_staleness_secs,
            min_usd_cents,
        };
        env.storage().instance().set(&DataKey::Config, &config);

        Ok(())
    }

    /// Records an immutable, oracle-attested receipt for one escrow. This does
    /// not move USDC; Trustless Work remains the escrow/custody layer.
    #[allow(deprecated)]
    pub fn lock_and_record(
        env: Env,
        sender: Address,
        recipient: Address,
        escrow_id: String,
        usdc_amount_stroops: i128,
        payout_rail: Symbol,
    ) -> Result<BridgeReceipt, BridgeError> {
        let config: BridgeConfig = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(BridgeError::NotInitialized)?;

        sender.require_auth();

        if usdc_amount_stroops <= 0 {
            return Err(BridgeError::InvalidAmount);
        }

        let usd_cents = usdc_amount_stroops / STROOPS_PER_CENT;
        if usd_cents < config.min_usd_cents {
            return Err(BridgeError::AmountBelowMinimum);
        }

        let receipt_key = DataKey::Receipt(escrow_id.clone());
        if env.storage().persistent().has(&receipt_key) {
            return Err(BridgeError::ReceiptAlreadyRecorded);
        }

        let oracle = ReflectorClient::new(&env, &config.oracle_address);
        let price_data = oracle
            .lastprice(&config.oracle_asset)
            .ok_or(BridgeError::OraclePriceUnavailable)?;

        let ledger_ts = env.ledger().timestamp();

        // A tick from the future is not trustworthy. Reject it rather than
        // letting saturating_sub treat it as perfectly fresh.
        if price_data.timestamp > ledger_ts {
            return Err(BridgeError::OraclePriceStale);
        }

        if ledger_ts.saturating_sub(price_data.timestamp) > config.max_staleness_secs {
            return Err(BridgeError::OraclePriceStale);
        }

        let oracle_decimals = oracle.decimals();

        let receipt = BridgeReceipt {
            escrow_id: escrow_id.clone(),
            sender: sender.clone(),
            recipient: recipient.clone(),
            usdc_amount_stroops,
            oracle_price: price_data.price,
            oracle_decimals,
            oracle_timestamp: price_data.timestamp,
            recorded_at_ledger_ts: ledger_ts,
            payout_rail: payout_rail.clone(),
        };

        env.storage().persistent().set(&receipt_key, &receipt);
        env.storage().persistent().extend_ttl(
            &receipt_key,
            RECEIPT_TTL_THRESHOLD,
            RECEIPT_TTL_EXTEND_TO,
        );

        env.events().publish(
            (symbol_short!("tulay_lck"), sender, escrow_id),
            (usdc_amount_stroops, price_data.price, payout_rail),
        );

        Ok(receipt)
    }

    /// Reads a receipt by Trustless Work engagement / escrow ID.
    pub fn get_receipt(env: Env, escrow_id: String) -> Option<BridgeReceipt> {
        env.storage().persistent().get(&DataKey::Receipt(escrow_id))
    }

    /// Exposes the configuration for the web app and for tests.
    pub fn get_config(env: Env) -> Option<BridgeConfig> {
        env.storage().instance().get(&DataKey::Config)
    }
}

mod test;
