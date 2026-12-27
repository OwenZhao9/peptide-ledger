import {
  KLEROS_ABI,
  KLEROS_ARBITRATOR,
  KLEROS_CHAIN,
  KLEROS_ESCROW,
  OnChainBatch,
} from '../data/kleros';
import { hasEscrowDeployment } from '../data/kleros';

type EIP1193Provider = {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
};

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

const loadEthers = () => import('ethers');

export function getInjectedProvider(): EIP1193Provider | null {
  return typeof window !== 'undefined' && window.ethereum ? window.ethereum : null;
}

/** Reads on-chain escrow state through the public Arbitrum Sepolia RPC (no wallet needed). */
export async function fetchBatches(): Promise<OnChainBatch[]> {
  if (!hasEscrowDeployment()) return [];
  const { JsonRpcProvider, Contract } = await loadEthers();
  const provider = new JsonRpcProvider(KLEROS_CHAIN.rpcUrl, KLEROS_CHAIN.id);
  const contract = new Contract(KLEROS_ESCROW, KLEROS_ABI, provider);
  const count = Number(await contract.nextBatchId());
  const out: OnChainBatch[] = [];
  for (let i = count - 1; i >= 0 && out.length < 20; i--) {
    const b = await contract.batches(i);
    out.push({
      id: i,
      supplierAgent: String(b[0]),
      challenger: String(b[1]),
      lotNumber: String(b[2]),
      coaHash: String(b[3]),
      evidenceUri: String(b[4]),
      bondAmount: BigInt(b[5]),
      disputeId: Number(b[6]),
      status: Number(b[7]),
    });
  }
  return out;
}

/** Reads the live Kleros V2 arbitration cost (wei, as decimal string) for the default court. */
export async function fetchArbitrationFee(): Promise<string> {
  const { JsonRpcProvider, Contract } = await loadEthers();
  const provider = new JsonRpcProvider(KLEROS_CHAIN.rpcUrl, KLEROS_CHAIN.id);
  const arb = new Contract(
    KLEROS_ARBITRATOR,
    ['function arbitrationCost(bytes extraData) view returns (uint256)'],
    provider
  );
  const cost = await arb.arbitrationCost('0x');
  return String(cost);
}

export async function connectWallet(): Promise<{ address: string; chainId: number }> {
  const eth = getInjectedProvider();
  if (!eth) {
    throw new Error('No Web3 wallet found. Install MetaMask (or another EIP-1193 wallet) to sign on-chain transactions.');
  }
  const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
  const chainHex = String(await eth.request({ method: 'eth_chainId' }));
  return { address: accounts[0], chainId: parseInt(chainHex, 16) };
}

export async function switchToKlerosChain(): Promise<void> {
  const eth = getInjectedProvider();
  if (!eth) throw new Error('No Web3 wallet found.');
  try {
    await eth.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: KLEROS_CHAIN.hexId }],
    });
  } catch (err) {
    const code = (err as { code?: number } | null)?.code;
    if (code === 4902) {
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: KLEROS_CHAIN.hexId,
            chainName: KLEROS_CHAIN.name,
            nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
            rpcUrls: [KLEROS_CHAIN.rpcUrl],
            blockExplorerUrls: [KLEROS_CHAIN.explorer],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export async function hashCoaText(text: string): Promise<string> {
  const { keccak256, toUtf8Bytes } = await loadEthers();
  return keccak256(toUtf8Bytes(text));
}

/**
 * Reads the live base fee from the public RPC and returns EIP-1559 fee overrides.
 * Wallet fee estimates can land below the current block base fee on Arbitrum
 * Sepolia; passing an explicit cap keeps eth_sendRawTransaction from being
 * rejected with "max fee per gas less than block base fee".
 */
async function fetchFeeOverrides(): Promise<{ maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }> {
  const { JsonRpcProvider } = await loadEthers();
  const provider = new JsonRpcProvider(KLEROS_CHAIN.rpcUrl, KLEROS_CHAIN.id);
  const block = await provider.getBlock('latest');
  const baseFee = BigInt(block?.baseFeePerGas ?? 0n);
  const maxPriorityFeePerGas = 1_000_000n;
  const maxFeePerGas = baseFee * 3n + maxPriorityFeePerGas;
  return { maxFeePerGas, maxPriorityFeePerGas };
}

export async function stakeBatch(lotNumber: string, coaHash: string, bondEth: string): Promise<string> {
  const eth = getInjectedProvider();
  if (!eth) throw new Error('No Web3 wallet found.');
  if (!hasEscrowDeployment()) throw new Error('Escrow contract address is not configured.');
  const { BrowserProvider, Contract, parseEther } = await loadEthers();
  const provider = new BrowserProvider(eth as never);
  const signer = await provider.getSigner();
  const contract = new Contract(KLEROS_ESCROW, KLEROS_ABI, signer);
  const fees = await fetchFeeOverrides();
  const tx = await contract.stakeBatchCoa(lotNumber, coaHash, { value: parseEther(bondEth), ...fees });
  const receipt = await tx.wait();
  return String(receipt?.hash ?? tx.hash);
}

export async function challengeBatch(
  batchId: number,
  evidenceUri: string
): Promise<{ hash: string; disputeId: number | null }> {
  const eth = getInjectedProvider();
  if (!eth) throw new Error('No Web3 wallet found.');
  if (!hasEscrowDeployment()) throw new Error('Escrow contract address is not configured.');
  const { BrowserProvider, Contract } = await loadEthers();
  const provider = new BrowserProvider(eth as never);
  const signer = await provider.getSigner();
  const arb = new Contract(
    KLEROS_ARBITRATOR,
    ['function arbitrationCost(bytes extraData) view returns (uint256)'],
    provider
  );
  const fee = BigInt(await arb.arbitrationCost('0x'));
  const contract = new Contract(KLEROS_ESCROW, KLEROS_ABI, signer);
  const fees = await fetchFeeOverrides();
  const tx = await contract.challengeBatchCoa(batchId, evidenceUri, { value: fee, ...fees });
  const receipt = await tx.wait();

  let disputeId: number | null = null;
  const logs = receipt?.logs ?? [];
  for (const log of logs) {
    try {
      const parsed = contract.interface.parseLog({ topics: [...log.topics], data: log.data });
      if (parsed && parsed.name === 'DisputeRaised') {
        disputeId = Number(parsed.args[1]);
      }
    } catch {
      // Not one of our events; skip.
    }
  }
  return { hash: String(receipt?.hash ?? tx.hash), disputeId };
}
