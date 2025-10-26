// Test setup file for Blood Bank Chaincode
const chai = require('chai');
const sinon = require('sinon');

// Configure chai
global.expect = chai.expect;
global.sinon = sinon;

// Mock fabric-shim for testing
const mockShim = {
    ClientIdentity: function() {
        return {
            getMSPID: sinon.stub().returns('Org1MSP'),
            getID: sinon.stub().returns('user1'),
            getAttributeValue: sinon.stub().returns(null)
        };
    }
};

// Mock the fabric-shim module
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function(id) {
    if (id === 'fabric-shim') {
        return mockShim;
    }
    return originalRequire.apply(this, arguments);
};

// Global test utilities
global.createMockContext = function() {
    return {
        stub: {
            putState: sinon.stub(),
            getState: sinon.stub(),
            deleteState: sinon.stub(),
            createCompositeKey: sinon.stub(),
            getStateByPartialCompositeKey: sinon.stub(),
            setEvent: sinon.stub(),
            getTxID: sinon.stub().returns('tx123'),
            getClientIdentity: sinon.stub().returns({
                getMSPID: sinon.stub().returns('Org1MSP'),
                getID: sinon.stub().returns('user1')
            })
        }
    };
};

global.createMockStub = function() {
    return {
        putState: sinon.stub(),
        getState: sinon.stub(),
        deleteState: sinon.stub(),
        createCompositeKey: sinon.stub(),
        getStateByPartialCompositeKey: sinon.stub(),
        setEvent: sinon.stub(),
        getTxID: sinon.stub().returns('tx123'),
        getClientIdentity: sinon.stub().returns({
            getMSPID: sinon.stub().returns('Org1MSP'),
            getID: sinon.stub().returns('user1')
        })
    };
};

// Mock date for consistent testing
const mockDate = new Date('2024-01-15T10:00:00Z');
global.Date = class extends Date {
    constructor(...args) {
        if (args.length === 0) {
            return mockDate;
        }
        return new (Date.bind.apply(Date, [null].concat(args)))();
    }
    
    static now() {
        return mockDate.getTime();
    }
};

console.log('Test setup completed');
