package main

import (
	"encoding/json"
	"fmt"
	"strconv"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// BloodUnit represents a blood unit in the system
type BloodUnit struct {
	ID          string    `json:"id"`
	BloodType   string    `json:"bloodType"`
	RhFactor    string    `json:"rhFactor"`
	Volume      int       `json:"volume"`
	Status      string    `json:"status"` // Available, Reserved, Used, Expired
	DonorID     string    `json:"donorId"`
	HospitalID  string    `json:"hospitalId"`
	BloodBankID string    `json:"bloodBankId"`
	CollectionDate time.Time `json:"collectionDate"`
	ExpiryDate  time.Time `json:"expiryDate"`
	Location    string    `json:"location"`
}

// BloodBankContract provides functions for managing blood units
type BloodBankContract struct {
	contractapi.Contract
}

// InitLedger initializes the ledger with sample data
func (s *BloodBankContract) InitLedger(ctx contractapi.TransactionContextInterface) error {
	bloodUnits := []BloodUnit{
		{
			ID:          "BU001",
			BloodType:   "A",
			RhFactor:    "Positive",
			Volume:      450,
			Status:      "Available",
			DonorID:     "DONOR001",
			HospitalID:  "",
			BloodBankID: "BB001",
			CollectionDate: time.Now().AddDate(0, 0, -5),
			ExpiryDate:  time.Now().AddDate(0, 0, 35),
			Location:    "Blood Bank Central",
		},
		{
			ID:          "BU002",
			BloodType:   "B",
			RhFactor:    "Negative",
			Volume:      450,
			Status:      "Available",
			DonorID:     "DONOR002",
			HospitalID:  "",
			BloodBankID: "BB001",
			CollectionDate: time.Now().AddDate(0, 0, -3),
			ExpiryDate:  time.Now().AddDate(0, 0, 37),
			Location:    "Blood Bank Central",
		},
		{
			ID:          "BU003",
			BloodType:   "O",
			RhFactor:    "Positive",
			Volume:      450,
			Status:      "Reserved",
			DonorID:     "DONOR003",
			HospitalID:  "HOSP001",
			BloodBankID: "BB001",
			CollectionDate: time.Now().AddDate(0, 0, -7),
			ExpiryDate:  time.Now().AddDate(0, 0, 33),
			Location:    "General Hospital",
		},
	}

	for _, bloodUnit := range bloodUnits {
		bloodUnitJSON, err := json.Marshal(bloodUnit)
		if err != nil {
			return err
		}

		err = ctx.GetStub().PutState(bloodUnit.ID, bloodUnitJSON)
		if err != nil {
			return fmt.Errorf("failed to put to world state. %v", err)
		}
	}

	return nil
}

// CreateBloodUnit creates a new blood unit
func (s *BloodBankContract) CreateBloodUnit(ctx contractapi.TransactionContextInterface, id, bloodType, rhFactor, donorID, bloodBankID, location string, volume int) error {
	exists, err := s.BloodUnitExists(ctx, id)
	if err != nil {
		return err
	}
	if exists {
		return fmt.Errorf("the blood unit %s already exists", id)
	}

	bloodUnit := BloodUnit{
		ID:          id,
		BloodType:   bloodType,
		RhFactor:    rhFactor,
		Volume:      volume,
		Status:      "Available",
		DonorID:     donorID,
		HospitalID:  "",
		BloodBankID: bloodBankID,
		CollectionDate: time.Now(),
		ExpiryDate:  time.Now().AddDate(0, 0, 42),
		Location:    location,
	}

	bloodUnitJSON, err := json.Marshal(bloodUnit)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, bloodUnitJSON)
}

// QueryBloodUnit returns the blood unit stored in the world state with given id
func (s *BloodBankContract) QueryBloodUnit(ctx contractapi.TransactionContextInterface, id string) (*BloodUnit, error) {
	bloodUnitJSON, err := ctx.GetStub().GetState(id)
	if err != nil {
		return nil, fmt.Errorf("failed to read from world state: %v", err)
	}
	if bloodUnitJSON == nil {
		return nil, fmt.Errorf("the blood unit %s does not exist", id)
	}

	var bloodUnit BloodUnit
	err = json.Unmarshal(bloodUnitJSON, &bloodUnit)
	if err != nil {
		return nil, err
	}

	return &bloodUnit, nil
}

// QueryAllBloodUnits returns all blood units found in world state
func (s *BloodBankContract) QueryAllBloodUnits(ctx contractapi.TransactionContextInterface) ([]*BloodUnit, error) {
	resultsIterator, err := ctx.GetStub().GetStateByRange("", "")
	if err != nil {
		return nil, err
	}
	defer resultsIterator.Close()

	var bloodUnits []*BloodUnit
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var bloodUnit BloodUnit
		err = json.Unmarshal(queryResponse.Value, &bloodUnit)
		if err != nil {
			return nil, err
		}
		bloodUnits = append(bloodUnits, &bloodUnit)
	}

	return bloodUnits, nil
}

// ReserveBloodUnit reserves a blood unit for a hospital
func (s *BloodBankContract) ReserveBloodUnit(ctx contractapi.TransactionContextInterface, id, hospitalID string) error {
	bloodUnit, err := s.QueryBloodUnit(ctx, id)
	if err != nil {
		return err
	}

	if bloodUnit.Status != "Available" {
		return fmt.Errorf("blood unit %s is not available for reservation", id)
	}

	bloodUnit.Status = "Reserved"
	bloodUnit.HospitalID = hospitalID

	bloodUnitJSON, err := json.Marshal(bloodUnit)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, bloodUnitJSON)
}

// UseBloodUnit marks a blood unit as used
func (s *BloodBankContract) UseBloodUnit(ctx contractapi.TransactionContextInterface, id string) error {
	bloodUnit, err := s.QueryBloodUnit(ctx, id)
	if err != nil {
		return err
	}

	if bloodUnit.Status != "Reserved" {
		return fmt.Errorf("blood unit %s is not reserved", id)
	}

	bloodUnit.Status = "Used"

	bloodUnitJSON, err := json.Marshal(bloodUnit)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, bloodUnitJSON)
}

// QueryBloodUnitsByType returns all blood units of a specific type
func (s *BloodBankContract) QueryBloodUnitsByType(ctx contractapi.TransactionContextInterface, bloodType string) ([]*BloodUnit, error) {
	queryString := fmt.Sprintf(`{"selector":{"bloodType":"%s"}}`, bloodType)
	return getQueryResultForQueryString(ctx, queryString)
}

// QueryBloodUnitsByStatus returns all blood units with a specific status
func (s *BloodBankContract) QueryBloodUnitsByStatus(ctx contractapi.TransactionContextInterface, status string) ([]*BloodUnit, error) {
	queryString := fmt.Sprintf(`{"selector":{"status":"%s"}}`, status)
	return getQueryResultForQueryString(ctx, queryString)
}

// QueryBloodUnitsByHospital returns all blood units reserved for a specific hospital
func (s *BloodBankContract) QueryBloodUnitsByHospital(ctx contractapi.TransactionContextInterface, hospitalID string) ([]*BloodUnit, error) {
	queryString := fmt.Sprintf(`{"selector":{"hospitalId":"%s"}}`, hospitalID)
	return getQueryResultForQueryString(ctx, queryString)
}

// BloodUnitExists returns true when blood unit with given ID exists in world state
func (s *BloodBankContract) BloodUnitExists(ctx contractapi.TransactionContextInterface, id string) (bool, error) {
	bloodUnitJSON, err := ctx.GetStub().GetState(id)
	if err != nil {
		return false, fmt.Errorf("failed to read from world state: %v", err)
	}

	return bloodUnitJSON != nil, nil
}

// getQueryResultForQueryString executes the passed in query string.
func getQueryResultForQueryString(ctx contractapi.TransactionContextInterface, queryString string) ([]*BloodUnit, error) {
	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, err
	}
	defer resultsIterator.Close()

	var bloodUnits []*BloodUnit
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var bloodUnit BloodUnit
		err = json.Unmarshal(queryResponse.Value, &bloodUnit)
		if err != nil {
			return nil, err
		}
		bloodUnits = append(bloodUnits, &bloodUnit)
	}

	return bloodUnits, nil
}

func main() {
	bloodBankContract, err := contractapi.NewChaincode(&BloodBankContract{})
	if err != nil {
		fmt.Printf("Error creating blood bank chaincode: %v", err)
		return
	}

	if err := bloodBankContract.Start(); err != nil {
		fmt.Printf("Error starting blood bank chaincode: %v", err)
	}
}
