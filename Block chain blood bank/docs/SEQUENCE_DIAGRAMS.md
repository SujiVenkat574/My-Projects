# Sequence Diagrams

## 1. Donation Flow

```plantuml
@startuml Donation Flow
actor Donor
participant "React Frontend" as Frontend
participant "Backend API" as Backend
participant "MongoDB" as MongoDB
participant "Fabric Chaincode" as Fabric
participant "Event Listener" as Listener

Donor -> Frontend: Fill donation form
Frontend -> Backend: POST /api/donations
activate Backend

Backend -> Backend: Validate input
Backend -> MongoDB: Create donation record
activate MongoDB
MongoDB --> Backend: Record created
deactivate MongoDB

Backend -> Fabric: submitTransaction('donateBlood', args)
activate Fabric
Fabric -> Fabric: Validate data
Fabric -> Fabric: Store on blockchain
Fabric -> Fabric: Emit BloodDonated event
Fabric --> Backend: Return txId
deactivate Fabric

Backend -> MongoDB: Update with chainTxId
activate MongoDB
MongoDB --> Backend: Updated
deactivate MongoDB

Backend --> Frontend: Success + txId
deactivate Backend

Frontend -> Frontend: Display verified donation

Listener -> Listener: Capture BloodDonated event
activate Listener
Listener -> MongoDB: Update verified=true
deactivate Listener
@enduml
```

## 2. Hospital Request Flow

```plantuml
@startuml Hospital Request Flow
actor Hospital
participant "React Frontend" as Frontend
participant "Backend API" as Backend
participant "MongoDB" as MongoDB
participant "Fabric Chaincode" as Fabric
participant "Event Listener" as Listener

Hospital -> Frontend: Fill request form
Frontend -> Backend: POST /api/requests
activate Backend

Backend -> MongoDB: Create request (Pending)
activate MongoDB
MongoDB --> Backend: Request created
deactivate MongoDB

Backend -> Fabric: submitTransaction('requestBlood', args)
activate Fabric

Fabric -> Fabric: Query available blood units
loop For each available donation
    Fabric -> Fabric: Check bloodType match
    Fabric -> Fabric: Check not expired
    Fabric -> Fabric: Calculate total units
end

alt Sufficient units available
    Fabric -> Fabric: Lock matched donations
    Fabric -> Fabric: Update status to Reserved
    Fabric -> Fabric: Emit BloodRequested event
    Fabric --> Backend: Success + matched donations
else Insufficient units
    Fabric --> Backend: Error: Insufficient units
end
deactivate Fabric

Backend -> MongoDB: Update request
activate MongoDB
MongoDB --> Backend: Request updated
deactivate MongoDB

Backend --> Frontend: Success + matched donations
deactivate Backend

Frontend -> Frontend: Display matching results

Listener -> Listener: Capture BloodRequested event
activate Listener
Listener -> MongoDB: Update request verified=true
Listener -> MongoDB: Update donations status=Reserved
deactivate Listener
@enduml
```

## 3. Transaction Verification Flow

```plantuml
@startuml Transaction Verification
actor User
participant "React Frontend" as Frontend
participant "Backend API" as Backend
participant "MongoDB" as MongoDB
participant "Fabric Chaincode" as Fabric

User -> Frontend: Click "Verify Transaction"
Frontend -> Backend: GET /api/tx/:txId
activate Backend

Backend -> MongoDB: Find transaction by txId
activate MongoDB
MongoDB --> Backend: Transaction found
deactivate MongoDB

Backend -> Fabric: evaluateTransaction('verifyTransaction', txId)
activate Fabric
Fabric -> Fabric: Query blockchain
Fabric --> Backend: Transaction verified
deactivate Fabric

Backend -> Backend: Update verification status
Backend --> Frontend: Verification result
deactivate Backend

Frontend -> Frontend: Show verification badge
@enduml
```

## 4. Event Processing Flow

```plantuml
@startuml Event Processing
participant "Fabric Network" as Fabric
participant "Event Listener" as Listener
participant "MongoDB" as MongoDB
participant "Backend API" as Backend

Fabric -> Fabric: Transaction committed
Fabric -> Fabric: Emit chaincode event

Listener -> Listener: Receive event
activate Listener
Listener -> MongoDB: Save ChaincodeEvent
activate MongoDB
MongoDB --> Listener: Event saved
deactivate MongoDB

Listener -> Listener: Process event
Listener -> MongoDB: Update related records
activate MongoDB
MongoDB --> Listener: Updated
deactivate MongoDB

Listener -> Listener: Mark event as processed
Listener -> MongoDB: Update event processed=true
deactivate Listener

MongoDB -> Backend: Available for queries
@enduml
```

