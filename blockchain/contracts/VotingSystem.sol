// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title VotingSystem
 * @dev Blockchain-based voting system for MUT Student Leadership Elections
 */
contract VotingSystem {
    
    /* ============================================
       STATE VARIABLES
       ============================================ */
    
    address public admin;
    
    struct Election {
        uint256 startTime;
        uint256 endTime;
        bool isActive;
        string title;
        string description;
    }
    
    struct Position {
        uint256 id;
        string name;
        string description;
        bool exists;
        uint256 candidateCount;
    }
    
    struct Candidate {
        uint256 id;
        uint256 positionId;
        address candidateAddress;
        string regNumber;
        bool approved;
        uint256 voteCount;
        bool exists;
    }
    
    struct Vote {
        address voter;
        uint256 candidateId;
        uint256 positionId;
        uint256 timestamp;
        string voteHash;
    }
    
    Election public currentElection;
    mapping(uint256 => Position) public positions;
    mapping(uint256 => Candidate) public candidates;
    mapping(uint256 => uint256[]) public positionCandidates;
    mapping(address => mapping(uint256 => bool)) public hasVoted;
    mapping(address => bool) public isRegisteredVoter;
    Vote[] public allVotes;
    
    uint256 public positionCount;
    uint256 public candidateCount;
    uint256 public totalVotes;
    
    /* ============================================
       EVENTS
       ============================================ */
    
    event ElectionCreated(string title, uint256 startTime, uint256 endTime);
    event ElectionStarted(uint256 startTime, uint256 endTime);
    event ElectionEnded(uint256 endTime);
    event ElectionStatusChanged(bool isActive);
    
    event PositionAdded(uint256 indexed positionId, string name);
    event CandidateAdded(uint256 indexed candidateId, uint256 indexed positionId, address candidateAddress);
    event CandidateApproved(uint256 indexed candidateId);
    
    event VoteCast(
        address indexed voter,
        uint256 indexed candidateId,
        uint256 indexed positionId,
        uint256 timestamp,
        string voteHash
    );
    
    event VoterRegistered(address indexed voter);
    
    /* ============================================
       MODIFIERS
       ============================================ */
    
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }
    
    modifier electionOpen() {
        require(currentElection.isActive, "Election is not active");
        require(block.timestamp >= currentElection.startTime, "Election has not started");
        require(block.timestamp <= currentElection.endTime, "Election has ended");
        _;
    }
    
    modifier onlyRegisteredVoter() {
        require(isRegisteredVoter[msg.sender], "Voter not registered");
        _;
    }
    
    /* ============================================
       CONSTRUCTOR
       ============================================ */
    
    constructor() {
        admin = msg.sender;
    }
    
    /* ============================================
       ADMIN FUNCTIONS
       ============================================ */
    
    function createElection(
        string memory _title,
        string memory _description,
        uint256 _startTime,
        uint256 _endTime
    ) external onlyAdmin {
        require(_startTime < _endTime, "Invalid election times");
        
        currentElection = Election({
            startTime: _startTime,
            endTime: _endTime,
            isActive: false,
            title: _title,
            description: _description
        });
        
        emit ElectionCreated(_title, _startTime, _endTime);
    }
    
    function activateElection() external onlyAdmin {
        require(!currentElection.isActive, "Election already active");
        currentElection.isActive = true;
        emit ElectionStarted(currentElection.startTime, currentElection.endTime);
    }
    
    function deactivateElection() external onlyAdmin {
        currentElection.isActive = false;
        emit ElectionEnded(block.timestamp);
    }
    
    function addPosition(string memory _name, string memory _description) external onlyAdmin {
        positionCount++;
        positions[positionCount] = Position({
            id: positionCount,
            name: _name,
            description: _description,
            exists: true,
            candidateCount: 0
        });
        emit PositionAdded(positionCount, _name);
    }
    
    function addCandidate(
        uint256 _positionId,
        address _candidateAddress,
        string memory _regNumber
    ) external onlyAdmin {
        require(positions[_positionId].exists, "Position does not exist");
        
        candidateCount++;
        candidates[candidateCount] = Candidate({
            id: candidateCount,
            positionId: _positionId,
            candidateAddress: _candidateAddress,
            regNumber: _regNumber,
            approved: true,
            voteCount: 0,
            exists: true
        });
        
        positionCandidates[_positionId].push(candidateCount);
        positions[_positionId].candidateCount++;
        
        emit CandidateAdded(candidateCount, _positionId, _candidateAddress);
    }
    
    function approveCandidate(uint256 _candidateId) external onlyAdmin {
        require(candidates[_candidateId].exists, "Candidate does not exist");
        candidates[_candidateId].approved = true;
        emit CandidateApproved(_candidateId);
    }
    
    function registerVoter(address _voter) external onlyAdmin {
        require(_voter != address(0), "Invalid voter address");
        require(!isRegisteredVoter[_voter], "Voter already registered");
        isRegisteredVoter[_voter] = true;
        emit VoterRegistered(_voter);
    }
    
    function registerVotersBatch(address[] memory _voters) external onlyAdmin {
        for (uint256 i = 0; i < _voters.length; i++) {
            if (!isRegisteredVoter[_voters[i]] && _voters[i] != address(0)) {
                isRegisteredVoter[_voters[i]] = true;
                emit VoterRegistered(_voters[i]);
            }
        }
    }
    
    /* ============================================
       VOTING FUNCTIONS
       ============================================ */
    
    function castVote(uint256 _candidateId, uint256 _positionId) 
        external 
        electionOpen 
        onlyRegisteredVoter 
    {
        require(!hasVoted[msg.sender][_positionId], "Already voted for this position");
        require(candidates[_candidateId].exists, "Candidate does not exist");
        require(candidates[_candidateId].approved, "Candidate not approved");
        require(candidates[_candidateId].positionId == _positionId, "Candidate not in this position");
        
        string memory voteHash = generateVoteHash(msg.sender, _candidateId, _positionId);
        
        allVotes.push(Vote({
            voter: msg.sender,
            candidateId: _candidateId,
            positionId: _positionId,
            timestamp: block.timestamp,
            voteHash: voteHash
        }));
        
        hasVoted[msg.sender][_positionId] = true;
        candidates[_candidateId].voteCount++;
        totalVotes++;
        
        emit VoteCast(msg.sender, _candidateId, _positionId, block.timestamp, voteHash);
    }
    
    function generateVoteHash(
        address _voter,
        uint256 _candidateId,
        uint256 _positionId
    ) internal view returns (string memory) {
        bytes32 hash = keccak256(
            abi.encodePacked(_voter, _candidateId, _positionId, block.timestamp)
        );
        return toHexString(hash);
    }
    
    function toHexString(bytes32 data) internal pure returns (string memory) {
        bytes memory hexChars = "0123456789abcdef";
        bytes memory str = new bytes(64);
        for (uint256 i = 0; i < 32; i++) {
            str[i * 2] = hexChars[uint8(data[i] >> 4)];
            str[i * 2 + 1] = hexChars[uint8(data[i] & 0x0f)];
        }
        return string(str);
    }
    
    /* ============================================
       VIEW FUNCTIONS
       ============================================ */
    
    function getElectionDetails() external view returns (
        string memory title,
        string memory description,
        uint256 startTime,
        uint256 endTime,
        bool isActive,
        bool isOpen
    ) {
        bool _isOpen = currentElection.isActive && 
                       block.timestamp >= currentElection.startTime && 
                       block.timestamp <= currentElection.endTime;
        
        return (
            currentElection.title,
            currentElection.description,
            currentElection.startTime,
            currentElection.endTime,
            currentElection.isActive,
            _isOpen
        );
    }
    
    function getCandidatesForPosition(uint256 _positionId) external view returns (uint256[] memory) {
        return positionCandidates[_positionId];
    }
    
    function getPositionResults(uint256 _positionId) external view returns (
        uint256[] memory candidateIds,
        uint256[] memory voteCounts
    ) {
        uint256[] memory candidateList = positionCandidates[_positionId];
        uint256[] memory votes = new uint256[](candidateList.length);
        
        for (uint256 i = 0; i < candidateList.length; i++) {
            votes[i] = candidates[candidateList[i]].voteCount;
        }
        
        return (candidateList, votes);
    }
    
    function hasVotedForPosition(address _voter, uint256 _positionId) external view returns (bool) {
        return hasVoted[_voter][_positionId];
    }
    
    function getTotalVotes() external view returns (uint256) {
        return totalVotes;
    }
    
    function isVoterRegistered(address _voter) external view returns (bool) {
        return isRegisteredVoter[_voter];
    }
}