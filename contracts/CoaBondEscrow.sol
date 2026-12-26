// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title CoaBondEscrow
 * @notice Kleros ERC-792 arbitrable escrow for COA (Certificate of Analysis)
 *         claims. A verification / supplier agent stakes an ETH bond behind a
 *         batch COA claim. A challenger can escalate the claim to a real Kleros
 *         arbitrator by paying the arbitration cost; the Kleros ruling is
 *         delivered through `rule()` and directly settles the bond and the
 *         agent's on-chain reputation.
 *
 *         Ruling semantics (2 choices):
 *           1 = COA valid  -> bond returned to agent, reputation +1
 *           2 = COA fraud  -> bond slashed to challenger, reputation -5
 *           0 = refused    -> bond stays staked (batch re-opened)
 */
interface IArbitrator {
    function createDispute(uint256 _choices, bytes calldata _extraData) external payable returns (uint256 disputeID);
    function arbitrationCost(bytes calldata _extraData) external view returns (uint256 cost);
}

interface IArbitrable {
    function rule(uint256 _disputeID, uint256 _ruling) external;
}

contract CoaBondEscrow is IArbitrable {
    enum BatchStatus {
        Staked,
        Disputed,
        VerifiedValid,
        SlashedFraud
    }

    struct CoaBatch {
        address payable supplierAgent;
        address payable challenger;
        string lotNumber;
        bytes32 coaHash;
        string evidenceUri;
        uint256 bondAmount;
        uint256 disputeId;
        BatchStatus status;
    }

    IArbitrator public immutable arbitrator;
    bytes public arbitratorExtraData;
    uint256 public nextBatchId;

    mapping(uint256 => CoaBatch) public batches;
    mapping(uint256 => uint256) public disputeToBatch;
    mapping(address => int256) public agentReputation;

    event BatchStaked(uint256 indexed batchId, address indexed supplierAgent, string lotNumber, bytes32 coaHash, uint256 bondAmount);
    event DisputeRaised(uint256 indexed batchId, uint256 indexed disputeId, address indexed challenger, string evidenceUri);
    event RulingExecuted(uint256 indexed batchId, uint256 indexed disputeId, uint256 ruling, int256 newReputation);

    constructor(IArbitrator _arbitrator, bytes memory _extraData) {
        arbitrator = _arbitrator;
        arbitratorExtraData = _extraData;
    }

    function stakeBatchCoa(string calldata lotNumber, bytes32 coaHash) external payable returns (uint256 batchId) {
        require(msg.value > 0, "Bond required");
        batchId = nextBatchId++;
        batches[batchId] = CoaBatch({
            supplierAgent: payable(msg.sender),
            challenger: payable(address(0)),
            lotNumber: lotNumber,
            coaHash: coaHash,
            evidenceUri: "",
            bondAmount: msg.value,
            disputeId: 0,
            status: BatchStatus.Staked
        });
        emit BatchStaked(batchId, msg.sender, lotNumber, coaHash, msg.value);
    }

    function challengeBatchCoa(uint256 batchId, string calldata evidenceUri) external payable {
        CoaBatch storage b = batches[batchId];
        require(b.status == BatchStatus.Staked, "Not in staked state");
        uint256 fee = arbitrator.arbitrationCost(arbitratorExtraData);
        require(msg.value >= fee, "Insufficient arbitration fee");

        uint256 disputeId = arbitrator.createDispute{value: fee}(2, arbitratorExtraData);
        b.challenger = payable(msg.sender);
        b.disputeId = disputeId;
        b.evidenceUri = evidenceUri;
        b.status = BatchStatus.Disputed;
        disputeToBatch[disputeId] = batchId;

        uint256 excess = msg.value - fee;
        if (excess > 0) {
            (bool refundOk, ) = payable(msg.sender).call{value: excess}("");
            require(refundOk, "Fee refund failed");
        }
        emit DisputeRaised(batchId, disputeId, msg.sender, evidenceUri);
    }

    function rule(uint256 _disputeID, uint256 _ruling) external override {
        require(msg.sender == address(arbitrator), "Only Kleros arbitrator");
        uint256 batchId = disputeToBatch[_disputeID];
        CoaBatch storage b = batches[batchId];
        require(b.status == BatchStatus.Disputed, "Not disputed");

        if (_ruling == 2) {
            b.status = BatchStatus.SlashedFraud;
            agentReputation[b.supplierAgent] -= 5;
            (bool ok, ) = b.challenger.call{value: b.bondAmount}("");
            require(ok, "Slash transfer failed");
        } else if (_ruling == 1) {
            b.status = BatchStatus.VerifiedValid;
            agentReputation[b.supplierAgent] += 1;
            (bool ok, ) = b.supplierAgent.call{value: b.bondAmount}("");
            require(ok, "Bond release failed");
        } else {
            // Refused to arbitrate: keep the bond staked and re-open the batch.
            b.status = BatchStatus.Staked;
            b.disputeId = 0;
            b.challenger = payable(address(0));
        }

        emit RulingExecuted(batchId, _disputeID, _ruling, agentReputation[b.supplierAgent]);
    }

    // FUNCTIONS_INSERT
}
