import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, buffCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_RESOURCE_ID = 101;
const ERR_INVALID_LOAN_DURATION = 102;
const ERR_INVALID_COLLATERAL_AMOUNT = 103;
const ERR_INVALID_RETURN_CONDITION = 104;
const ERR_LOAN_ALREADY_EXISTS = 105;
const ERR_LOAN_NOT_FOUND = 106;
const ERR_LOAN_NOT_ACTIVE = 107;
const ERR_LOAN_EXPIRED = 108;
const ERR_INVALID_STATUS = 109;
const ERR_INSUFFICIENT_COLLATERAL = 110;
const ERR_INVALID_LENDER = 111;
const ERR_INVALID_BORROWER = 112;
const ERR_TRANSFER_FAILED = 113;
const ERR_INVALID_UPDATE = 114;
const ERR_MAX_LOANS_EXCEEDED = 115;
const ERR_INVALID_INTEREST_RATE = 116;
const ERR_INVALID_GRACE_PERIOD = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_CURRENCY = 119;
const ERR_INVALID_QUANTITY = 120;
const ERR_INVALID_CONDITION = 121;
const ERR_INVALID_TIMESTAMP = 122;
const ERR_AUTHORITY_NOT_VERIFIED = 123;
const ERR_INVALID_MIN_LOAN = 124;
const ERR_INVALID_MAX_LOAN = 125;

interface Loan {
  resourceId: number;
  lender: string;
  borrower: string | null;
  loanDuration: number;
  collateralAmount: number;
  returnCondition: string;
  startTimestamp: number;
  endTimestamp: number | null;
  status: string;
  interestRate: number;
  gracePeriod: number;
  location: string;
  currency: string;
  quantity: number;
  conditionHash: Uint8Array;
}

interface LoanUpdate {
  updateDuration: number;
  updateCollateral: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class LendingContractMock {
  state: {
    nextLoanId: number;
    maxLoans: number;
    creationFee: number;
    authorityContract: string | null;
    loans: Map<number, Loan>;
    loanUpdates: Map<number, LoanUpdate>;
    loansByResource: Map<number, number>;
  } = {
    nextLoanId: 0,
    maxLoans: 10000,
    creationFee: 500,
    authorityContract: null,
    loans: new Map(),
    loanUpdates: new Map(),
    loansByResource: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1LENDER";
  authorities: Set<string> = new Set(["ST1LENDER"]);
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextLoanId: 0,
      maxLoans: 10000,
      creationFee: 500,
      authorityContract: null,
      loans: new Map(),
      loanUpdates: new Map(),
      loansByResource: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1LENDER";
    this.authorities = new Set(["ST1LENDER"]);
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMaxLoans(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: ERR_INVALID_UPDATE };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.maxLoans = newMax;
    return { ok: true, value: true };
  }

  setCreationFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: ERR_INVALID_UPDATE };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    this.state.creationFee = newFee;
    return { ok: true, value: true };
  }

  createLendingOffer(
    resourceId: number,
    loanDuration: number,
    collateralAmount: number,
    returnCondition: string,
    interestRate: number,
    gracePeriod: number,
    location: string,
    currency: string,
    quantity: number,
    conditionHash: Uint8Array
  ): Result<number> {
    if (this.state.nextLoanId >= this.state.maxLoans) return { ok: false, value: ERR_MAX_LOANS_EXCEEDED };
    if (resourceId <= 0) return { ok: false, value: ERR_INVALID_RESOURCE_ID };
    if (loanDuration <= 0 || loanDuration > 365) return { ok: false, value: ERR_INVALID_LOAN_DURATION };
    if (collateralAmount <= 0) return { ok: false, value: ERR_INVALID_COLLATERAL_AMOUNT };
    if (!returnCondition || returnCondition.length > 100) return { ok: false, value: ERR_INVALID_RETURN_CONDITION };
    if (interestRate > 20) return { ok: false, value: ERR_INVALID_INTEREST_RATE };
    if (gracePeriod > 30) return { ok: false, value: ERR_INVALID_GRACE_PERIOD };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (quantity <= 0) return { ok: false, value: ERR_INVALID_QUANTITY };
    if (conditionHash.length !== 32) return { ok: false, value: ERR_INVALID_CONDITION };
    if (this.state.loansByResource.has(resourceId)) return { ok: false, value: ERR_LOAN_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.creationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextLoanId;
    const loan: Loan = {
      resourceId,
      lender: this.caller,
      borrower: null,
      loanDuration,
      collateralAmount,
      returnCondition,
      startTimestamp: this.blockHeight,
      endTimestamp: null,
      status: "offered",
      interestRate,
      gracePeriod,
      location,
      currency,
      quantity,
      conditionHash,
    };
    this.state.loans.set(id, loan);
    this.state.loansByResource.set(resourceId, id);
    this.state.nextLoanId++;
    return { ok: true, value: id };
  }

  getLoan(id: number): Loan | null {
    return this.state.loans.get(id) || null;
  }

  acceptOffer(loanId: number, providedCollateral: number): Result<boolean> {
    const loan = this.state.loans.get(loanId);
    if (!loan) return { ok: false, value: ERR_LOAN_NOT_FOUND };
    if (loan.status !== "offered") return { ok: false, value: ERR_LOAN_NOT_ACTIVE };
    if (providedCollateral < loan.collateralAmount) return { ok: false, value: ERR_INSUFFICIENT_COLLATERAL };

    this.stxTransfers.push({ amount: providedCollateral, from: this.caller, to: loan.lender });

    const updated: Loan = {
      ...loan,
      borrower: this.caller,
      startTimestamp: this.blockHeight,
      status: "active",
    };
    this.state.loans.set(loanId, updated);
    return { ok: true, value: true };
  }

  endLoan(loanId: number, returnedCondition: Uint8Array): Result<boolean> {
    const loan = this.state.loans.get(loanId);
    if (!loan) return { ok: false, value: ERR_LOAN_NOT_FOUND };
    if (loan.status !== "active") return { ok: false, value: ERR_LOAN_NOT_ACTIVE };
    if (loan.borrower !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!returnedCondition.every((v, i) => v === loan.conditionHash[i])) return { ok: false, value: ERR_INVALID_CONDITION };
    const maxEndTime = loan.startTimestamp + loan.loanDuration + loan.gracePeriod;
    if (this.blockHeight > maxEndTime) return { ok: false, value: ERR_LOAN_EXPIRED };

    this.stxTransfers.push({ amount: loan.collateralAmount, from: loan.lender, to: this.caller });

    const updated: Loan = {
      ...loan,
      endTimestamp: this.blockHeight,
      status: "completed",
    };
    this.state.loans.set(loanId, updated);
    this.state.loansByResource.delete(loan.resourceId);
    return { ok: true, value: true };
  }

  updateLoan(loanId: number, updateDuration: number, updateCollateral: number): Result<boolean> {
    const loan = this.state.loans.get(loanId);
    if (!loan) return { ok: false, value: ERR_LOAN_NOT_FOUND };
    if (loan.lender !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (loan.status !== "offered") return { ok: false, value: ERR_LOAN_NOT_ACTIVE };
    if (updateDuration <= 0 || updateDuration > 365) return { ok: false, value: ERR_INVALID_LOAN_DURATION };
    if (updateCollateral <= 0) return { ok: false, value: ERR_INVALID_COLLATERAL_AMOUNT };

    const updated: Loan = {
      ...loan,
      loanDuration: updateDuration,
      collateralAmount: updateCollateral,
    };
    this.state.loans.set(loanId, updated);
    this.state.loanUpdates.set(loanId, {
      updateDuration,
      updateCollateral,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getLoanCount(): Result<number> {
    return { ok: true, value: this.state.nextLoanId };
  }

  checkLoanExistence(resourceId: number): Result<boolean> {
    return { ok: true, value: this.state.loansByResource.has(resourceId) };
  }
}

describe("LendingContract", () => {
  let contract: LendingContractMock;

  beforeEach(() => {
    contract = new LendingContractMock();
    contract.reset();
  });

  it("creates a lending offer successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const loan = contract.getLoan(0);
    expect(loan?.resourceId).toBe(1);
    expect(loan?.lender).toBe("ST1LENDER");
    expect(loan?.borrower).toBe(null);
    expect(loan?.loanDuration).toBe(30);
    expect(loan?.collateralAmount).toBe(100);
    expect(loan?.returnCondition).toBe("good condition");
    expect(loan?.startTimestamp).toBe(0);
    expect(loan?.endTimestamp).toBe(null);
    expect(loan?.status).toBe("offered");
    expect(loan?.interestRate).toBe(5);
    expect(loan?.gracePeriod).toBe(7);
    expect(loan?.location).toBe("LocationX");
    expect(loan?.currency).toBe("STX");
    expect(loan?.quantity).toBe(10);
    expect(loan?.conditionHash).toEqual(conditionHash);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1LENDER", to: "ST2AUTH" }]);
  });

  it("rejects duplicate resource id", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    const result = contract.createLendingOffer(
      1,
      60,
      200,
      "better condition",
      10,
      14,
      "LocationY",
      "USD",
      20,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LOAN_ALREADY_EXISTS);
  });

  it("rejects without authority contract", () => {
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid loan duration", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      1,
      366,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_LOAN_DURATION);
  });

  it("rejects invalid collateral amount", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      1,
      30,
      0,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_COLLATERAL_AMOUNT);
  });

  it("rejects invalid interest rate", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      21,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_INTEREST_RATE);
  });

  it("accepts offer successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    const result = contract.acceptOffer(0, 100);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const loan = contract.getLoan(0);
    expect(loan?.borrower).toBe("ST3BORROWER");
    expect(loan?.status).toBe("active");
    expect(contract.stxTransfers).toEqual([
      { amount: 500, from: "ST1LENDER", to: "ST2AUTH" },
      { amount: 100, from: "ST3BORROWER", to: "ST1LENDER" },
    ]);
  });

  it("rejects accept with insufficient collateral", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    const result = contract.acceptOffer(0, 99);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_COLLATERAL);
  });

  it("ends loan successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    contract.acceptOffer(0, 100);
    contract.blockHeight = 20;
    const result = contract.endLoan(0, conditionHash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const loan = contract.getLoan(0);
    expect(loan?.endTimestamp).toBe(20);
    expect(loan?.status).toBe("completed");
    expect(contract.stxTransfers).toEqual([
      { amount: 500, from: "ST1LENDER", to: "ST2AUTH" },
      { amount: 100, from: "ST3BORROWER", to: "ST1LENDER" },
      { amount: 100, from: "ST1LENDER", to: "ST3BORROWER" },
    ]);
  });

  it("rejects end loan with wrong condition", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const wrongHash = new Uint8Array(32).fill(2);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    contract.acceptOffer(0, 100);
    contract.blockHeight = 20;
    const result = contract.endLoan(0, wrongHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CONDITION);
  });

  it("rejects end loan if expired", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    contract.acceptOffer(0, 100);
    contract.blockHeight = 38;
    const result = contract.endLoan(0, conditionHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LOAN_EXPIRED);
  });

  it("updates loan successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.blockHeight = 5;
    const result = contract.updateLoan(0, 45, 150);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const loan = contract.getLoan(0);
    expect(loan?.loanDuration).toBe(45);
    expect(loan?.collateralAmount).toBe(150);
    const update = contract.state.loanUpdates.get(0);
    expect(update?.updateDuration).toBe(45);
    expect(update?.updateCollateral).toBe(150);
    expect(update?.updateTimestamp).toBe(5);
    expect(update?.updater).toBe("ST1LENDER");
  });

  it("rejects update by non-lender", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateLoan(0, 45, 150);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects update on active loan", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.caller = "ST3BORROWER";
    contract.acceptOffer(0, 100);
    contract.caller = "ST1LENDER";
    const result = contract.updateLoan(0, 45, 150);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_LOAN_NOT_ACTIVE);
  });

  it("sets creation fee successfully", () => {
    contract.setAuthorityContract("ST2AUTH");
    const result = contract.setCreationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.creationFee).toBe(1000);
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1LENDER", to: "ST2AUTH" }]);
  });

  it("rejects creation fee change without authority", () => {
    const result = contract.setCreationFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("returns correct loan count", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    contract.createLendingOffer(
      2,
      60,
      200,
      "better condition",
      10,
      14,
      "LocationY",
      "USD",
      20,
      conditionHash
    );
    const result = contract.getLoanCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks loan existence correctly", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    const result = contract.checkLoanExistence(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkLoanExistence(99);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects offer creation with zero resource id", () => {
    contract.setAuthorityContract("ST2AUTH");
    const conditionHash = new Uint8Array(32).fill(1);
    const result = contract.createLendingOffer(
      0,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RESOURCE_ID);
  });

  it("rejects offer creation with max loans exceeded", () => {
    contract.setAuthorityContract("ST2AUTH");
    contract.state.maxLoans = 1;
    const conditionHash = new Uint8Array(32).fill(1);
    contract.createLendingOffer(
      1,
      30,
      100,
      "good condition",
      5,
      7,
      "LocationX",
      "STX",
      10,
      conditionHash
    );
    const result = contract.createLendingOffer(
      2,
      60,
      200,
      "better condition",
      10,
      14,
      "LocationY",
      "USD",
      20,
      conditionHash
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_LOANS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2AUTH");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2AUTH");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });
});