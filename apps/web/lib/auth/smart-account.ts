import "server-only";

import {
  Address,
  FeeBumpTransaction,
  StrKey,
  TransactionBuilder,
  hash,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";

import { env } from "../env";
import { AppError } from "../errors";

function fail(message: string): never {
  throw new AppError(message, {
    code: "SMART_ACCOUNT_DEPLOYMENT_INVALID",
    status: 400,
  });
}

function createdContractId(
  preimage: xdr.ContractIdPreimage,
  networkPassphrase: string,
): string | null {
  if (preimage.switch().name !== "contractIdPreimageFromAddress") return null;
  const hashPreimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(networkPassphrase)),
      contractIdPreimage: preimage,
    }),
  );
  return StrKey.encodeContract(hash(hashPreimage.toXDR()));
}

function assertConstructor(
  create: xdr.CreateContractArgsV2,
  input: {
    expectedPublicKey: Buffer;
    credentialId: string;
    webauthnVerifierAddress: string;
  },
): void {
  const args = create.constructorArgs();
  if (args.length !== 2 || args[0]?.switch().name !== "scvVec") {
    fail("Smart account constructor did not include one signer vector and one policy map.");
  }

  const signers = args[0].vec() ?? [];
  if (signers.length !== 1) {
    fail("Smart account constructor must contain exactly one initial passkey signer.");
  }

  const signer = signers[0];
  if (signer.switch().name !== "scvVec") {
    fail("Smart account signer encoding is invalid.");
  }
  const signerItems = signer.vec() ?? [];
  if (
    signerItems.length < 3 ||
    signerItems[0]?.switch().name !== "scvSymbol" ||
    signerItems[1]?.switch().name !== "scvAddress" ||
    signerItems[2]?.switch().name !== "scvBytes"
  ) {
    fail("Smart account initial signer is not an External WebAuthn signer.");
  }

  const signerKind = signerItems[0].sym();
  if (signerKind.toString() !== "External") {
    fail("Smart account initial signer is not an External WebAuthn signer.");
  }

  const verifier = Address.fromScAddress(signerItems[1].address()).toString();
  if (verifier !== input.webauthnVerifierAddress) {
    fail("Smart account uses an unexpected WebAuthn verifier contract.");
  }

  const keyData = signerItems[2].bytes();
  const expectedKeyData = Buffer.concat([
    input.expectedPublicKey,
    Buffer.from(input.credentialId, "base64url"),
  ]);
  if (
    keyData.length <= 65 ||
    keyData[0] !== 0x04 ||
    !keyData.equals(expectedKeyData)
  ) {
    fail("Smart account signer does not match the registered passkey credential.");
  }

  const policies = args[1];
  if (
    policies.switch().name !== "scvMap" ||
    (policies.map()?.length ?? 0) !== 0
  ) {
    fail("Smart account constructor contains unexpected default policies.");
  }
}

export async function verifySmartAccountDeployment(input: {
  contractId: string;
  deploymentTxHash: string;
  credentialId: string;
  secp256r1PublicKey: string;
}): Promise<void> {
  if (!/^C[A-Z2-7]{55}$/.test(input.contractId)) {
    fail("Smart account contract ID is malformed.");
  }
  if (!/^[0-9a-f]{64}$/i.test(input.deploymentTxHash)) {
    fail("Deployment transaction hash is malformed.");
  }

  const expectedPublicKey = Buffer.from(input.secp256r1PublicKey, "base64url");
  if (expectedPublicKey.length !== 65 || expectedPublicKey[0] !== 0x04) {
    fail("Registered passkey public key is malformed.");
  }

  const server = new rpc.Server(env.stellar.rpcUrl, {
    allowHttp: env.stellar.rpcUrl.startsWith("http://"),
  });

  const transaction = await server
    .getTransaction(input.deploymentTxHash)
    .catch((error) => {
      throw new AppError(
        error instanceof Error
          ? `Could not read the smart account deployment transaction: ${error.message}`
          : "Could not read the smart account deployment transaction.",
        {
          code: "SMART_ACCOUNT_DEPLOYMENT_UNREADABLE",
          status: 502,
          cause: error,
        },
      );
    });

  if (transaction.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    fail("Smart account deployment transaction did not succeed on testnet.");
  }

  const parsed = TransactionBuilder.fromXDR(
    transaction.envelopeXdr,
    env.stellar.networkPassphrase,
  );
  const tx =
    parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;

  const matches: xdr.CreateContractArgsV2[] = [];
  for (const operation of tx.operations) {
    if (operation.type !== "invokeHostFunction") continue;
    const func = operation.func;
    if (func.switch().name !== "hostFunctionTypeCreateContractV2") continue;
    const create = func.createContractV2();
    let created: string | null;
    try {
      created = createdContractId(
        create.contractIdPreimage(),
        env.stellar.networkPassphrase,
      );
    } catch {
      continue;
    }
    if (created === input.contractId) {
      matches.push(create);
    }
  }

  if (matches.length === 0) {
    fail("Deployment transaction did not create the claimed smart account contract.");
  }
  if (matches.length > 1) {
    fail("Deployment transaction contains ambiguous smart account creation operations.");
  }

  const create = matches[0];
  const executable = create.executable();
  if (executable.switch().name !== "contractExecutableWasm") {
    fail("Smart account was not deployed from WASM.");
  }
  const actualWasmHash = executable.wasmHash().toString("hex");
  if (
    actualWasmHash.toLowerCase() !==
    env.smartAccount.accountWasmHash.toLowerCase()
  ) {
    fail("Smart account WASM hash does not match the configured account contract.");
  }

  assertConstructor(create, {
    expectedPublicKey,
    credentialId: input.credentialId,
    webauthnVerifierAddress: env.smartAccount.webauthnVerifierAddress,
  });
}
