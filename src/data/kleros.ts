/** On-chain Kleros integration constants (Arbitrum Sepolia testnet). */
export const KLEROS_CHAIN = {
  id: 421614,
  hexId: '0x66eee',
  name: 'Arbitrum Sepolia',
  rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
  explorer: 'https://sepolia.arbiscan.io',
  currency: 'ETH',
} as const;

/** Kleros V2 KlerosCore proxy on Arbitrum Sepolia (official testnet arbitrator). */
export const KLEROS_ARBITRATOR = '0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479';

/**
 * CoaBondEscrow deployment. Filled in after `forge create`; the UI only enables
 * write actions when a valid address is configured.
 */
export const KLEROS_ESCROW = '0x17AdFe3724EaE100F815fA0746Db8bA505e044ed';

export const KLEROS_ABI = [
  'function nextBatchId() view returns (uint256)',
  'function batches(uint256) view returns (address supplierAgent, address challenger, string lotNumber, bytes32 coaHash, string evidenceUri, uint256 bondAmount, uint256 disputeId, uint8 status)',
  'function agentReputation(address) view returns (int256)',
  'function arbitrator() view returns (address)',
  'function arbitratorExtraData() view returns (bytes)',
  'function stakeBatchCoa(string lotNumber, bytes32 coaHash) payable returns (uint256)',
  'function challengeBatchCoa(uint256 batchId, string evidenceUri) payable',
  'function arbitrationCost(bytes extraData) view returns (uint256)',
  'event BatchStaked(uint256 indexed batchId, address indexed supplierAgent, string lotNumber, bytes32 coaHash, uint256 bondAmount)',
  'event DisputeRaised(uint256 indexed batchId, uint256 indexed disputeId, address indexed challenger, string evidenceUri)',
  'event RulingExecuted(uint256 indexed batchId, uint256 indexed disputeId, uint256 ruling, int256 newReputation)',
] as const;

export const BATCH_STATUS_LABEL = [
  'Staked',
  'Disputed',
  'Verified valid',
  'Slashed (fraud)',
] as const;

export const hasEscrowDeployment = (): boolean =>
  /^0x[0-9a-fA-F]{40}$/.test(KLEROS_ESCROW) && !/^0x0{40}$/.test(KLEROS_ESCROW);

export interface OnChainBatch {
  id: number;
  supplierAgent: string;
  challenger: string;
  lotNumber: string;
  coaHash: string;
  evidenceUri: string;
  bondAmount: bigint;
  disputeId: number;
  status: number;
}
