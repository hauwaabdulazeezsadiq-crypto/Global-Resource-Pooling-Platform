# 🌍 Global Resource Pooling Platform

Welcome to a decentralized platform for international resource sharing! This Web3 project enables countries to lend and borrow critical equipment (e.g., medical supplies, disaster relief tools, or infrastructure machinery) in a transparent, tamper-proof manner using the Stacks blockchain and Clarity smart contracts. It solves real-world problems like inefficiency in global aid distribution, lack of transparency in international lending, and corruption risks by providing immutable tracking, automated compliance, and verifiable accountability.

## ✨ Features

🔗 Register countries as verified participants  
📦 Catalog and register lendable equipment with detailed metadata  
🤝 Initiate secure lending agreements with automated terms  
🚀 Real-time tracking of resource status and location updates  
⚖️ Built-in dispute resolution and arbitration mechanisms  
💰 Collateral management for high-value loans  
📊 Immutable audit logs for transparency and compliance reporting  
🗳️ Governance for platform rules and upgrades  
🔒 Prevent unauthorized transfers or duplicates  
🌐 Cross-border verification of resource authenticity and return

## 🛠 How It Works

**For Lenders (Countries Offering Equipment)**  
- Register your country and verify identity via the UserRegistry contract.  
- Add equipment to the pool using ResourceRegistry, including details like type, quantity, condition, and hash for authenticity.  
- Create a lending offer via LendingContract, specifying terms like duration, collateral requirements, and return conditions.  

**For Borrowers (Countries Requesting Equipment)**  
- Search available resources using ResourceRegistry queries.  
- Accept a lending offer, post collateral if required (via PaymentContract), and sign the agreement.  
- Update resource status during use through TrackingContract (e.g., "in transit," "deployed," "returned").  

**For All Participants**  
- Monitor loans with real-time events and notifications.  
- In case of issues, invoke DisputeResolution to escalate and resolve.  
- Access audit logs via AuditLogContract for full transparency.  
- Participate in governance votes to evolve the platform rules.  

The platform ensures all transactions are recorded on-chain, reducing fraud and enabling global oversight by NGOs or international bodies.

## 📜 Smart Contracts Overview

This project is built with 8 Clarity smart contracts for modularity, security, and scalability. Each contract handles a specific aspect of the platform:

1. **UserRegistry.clar**  
   - Manages country registrations and verifications.  
   - Functions: `register-user` (add country with proof), `verify-user` (check eligibility), `get-user-details`.  
   - Traits: Uses NFTs for unique country identifiers.  

2. **ResourceRegistry.clar**  
   - Catalogs equipment available for lending.  
   - Functions: `register-resource` (add item with hash, metadata), `update-resource-status`, `get-resource-details`.  
   - Prevents duplicates by checking unique hashes.  

3. **LendingContract.clar**  
   - Handles creation and acceptance of lending agreements.  
   - Functions: `create-lending-offer`, `accept-offer` (transfers control), `end-loan` (confirms return).  
   - Enforces terms like loan duration via block-height checks.  

4. **TrackingContract.clar**  
   - Tracks resource movement and status updates.  
   - Functions: `update-location`, `log-status-change`, `get-tracking-history`.  
   - Immutable logs for each update, tied to timestamps.  

5. **DisputeResolution.clar**  
   - Manages disputes over loans (e.g., damaged returns).  
   - Functions: `file-dispute`, `vote-on-resolution` (multi-party arbitration), `resolve-dispute`.  
   - Integrates with Governance for fair outcomes.  

6. **PaymentContract.clar**  
   - Handles collateral, fees, or penalties using STX or fungible tokens.  
   - Functions: `deposit-collateral`, `release-collateral`, `apply-penalty`.  
   - Escrow mechanism for secure holding during loans.  

7. **AuditLogContract.clar**  
   - Provides a centralized, immutable log of all platform activities.  
   - Functions: `log-event` (called by other contracts), `query-logs` (filtered by time/resource).  
   - Ensures transparency for audits by external parties.  

8. **GovernanceContract.clar**  
   - Enables decentralized decision-making for platform updates.  
   - Functions: `propose-change`, `vote-on-proposal`, `execute-proposal`.  
   - Token-based voting weighted by participant stakes.  

## 🚀 Getting Started

1. Install the Clarinet SDK for Clarity development.  
2. Deploy the contracts on Stacks testnet.  
3. Interact via the Stacks Wallet or custom frontend.  
4. Test end-to-end: Register a user, add a resource, lend it, track it, and resolve a mock dispute.  

This project promotes global cooperation while leveraging blockchain for trustless execution. Fork and contribute to make international aid more efficient!