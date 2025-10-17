(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-RESOURCE-ID u101)
(define-constant ERR-INVALID-LOAN-DURATION u102)
(define-constant ERR-INVALID-COLLATERAL-AMOUNT u103)
(define-constant ERR-INVALID-RETURN-CONDITION u104)
(define-constant ERR-LOAN-ALREADY-EXISTS u105)
(define-constant ERR-LOAN-NOT-FOUND u106)
(define-constant ERR-LOAN-NOT-ACTIVE u107)
(define-constant ERR-LOAN-EXPIRED u108)
(define-constant ERR-INVALID-STATUS u109)
(define-constant ERR-INSUFFICIENT-COLLATERAL u110)
(define-constant ERR-INVALID-LENDER u111)
(define-constant ERR-INVALID-BORROWER u112)
(define-constant ERR-TRANSFER-FAILED u113)
(define-constant ERR-INVALID-UPDATE u114)
(define-constant ERR-MAX-LOANS-EXCEEDED u115)
(define-constant ERR-INVALID-INTEREST-RATE u116)
(define-constant ERR-INVALID-GRACE-PERIOD u117)
(define-constant ERR-INVALID-LOCATION u118)
(define-constant ERR-INVALID-CURRENCY u119)
(define-constant ERR-INVALID-QUANTITY u120)
(define-constant ERR-INVALID-CONDITION u121)
(define-constant ERR-INVALID-TIMESTAMP u122)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u123)
(define-constant ERR-INVALID-MIN-LOAN u124)
(define-constant ERR-INVALID-MAX_LOAN u125)

(define-data-var next-loan-id uint u0)
(define-data-var max-loans uint u10000)
(define-data-var creation-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map loans
  uint
  {
    resource-id: uint,
    lender: principal,
    borrower: (optional principal),
    loan-duration: uint,
    collateral-amount: uint,
    return-condition: (string-utf8 100),
    start-timestamp: uint,
    end-timestamp: (optional uint),
    status: (string-utf8 20),
    interest-rate: uint,
    grace-period: uint,
    location: (string-utf8 100),
    currency: (string-utf8 20),
    quantity: uint,
    condition-hash: (buff 32)
  }
)

(define-map loans-by-resource
  uint
  uint
)

(define-map loan-updates
  uint
  {
    update-duration: uint,
    update-collateral: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-loan (id uint))
  (map-get? loans id)
)

(define-read-only (get-loan-updates (id uint))
  (map-get? loan-updates id)
)

(define-read-only (is-loan-active (resource-id uint))
  (is-some (map-get? loans-by-resource resource-id))
)

(define-private (validate-resource-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-RESOURCE-ID))
)

(define-private (validate-loan-duration (duration uint))
  (if (and (> duration u0) (<= duration u365))
      (ok true)
      (err ERR-INVALID-LOAN-DURATION))
)

(define-private (validate-collateral-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-COLLATERAL-AMOUNT))
)

(define-private (validate-return-condition (condition (string-utf8 100)))
  (if (and (> (len condition) u0) (<= (len condition) u100))
      (ok true)
      (err ERR-INVALID-RETURN-CONDITION))
)

(define-private (validate-interest-rate (rate uint))
  (if (<= rate u20)
      (ok true)
      (err ERR-INVALID-INTEREST-RATE))
)

(define-private (validate-grace-period (period uint))
  (if (<= period u30)
      (ok true)
      (err ERR-INVALID-GRACE-PERIOD))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-quantity (qty uint))
  (if (> qty u0)
      (ok true)
      (err ERR-INVALID-QUANTITY))
)

(define-private (validate-condition-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-CONDITION))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-private (validate-min-loan (min uint))
  (if (> min u0)
      (ok true)
      (err ERR-INVALID-MIN_LOAN))
)

(define-private (validate-max-loan (max uint))
  (if (> max u0)
      (ok true)
      (err ERR-INVALID-MAX_LOAN))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-loans (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID_UPDATE))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-loans new-max)
    (ok true)
  )
)

(define-public (set-creation-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID_UPDATE))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set creation-fee new-fee)
    (ok true)
  )
)

(define-public (create-lending-offer
  (resource-id uint)
  (loan-duration uint)
  (collateral-amount uint)
  (return-condition (string-utf8 100))
  (interest-rate uint)
  (grace-period uint)
  (location (string-utf8 100))
  (currency (string-utf8 20))
  (quantity uint)
  (condition-hash (buff 32))
)
  (let (
        (next-id (var-get next-loan-id))
        (current-max (var-get max-loans))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-LOANS-EXCEEDED))
    (try! (validate-resource-id resource-id))
    (try! (validate-loan-duration loan-duration))
    (try! (validate-collateral-amount collateral-amount))
    (try! (validate-return-condition return-condition))
    (try! (validate-interest-rate interest-rate))
    (try! (validate-grace-period grace-period))
    (try! (validate-location location))
    (try! (validate-currency currency))
    (try! (validate-quantity quantity))
    (try! (validate-condition-hash condition-hash))
    (asserts! (is-none (map-get? loans-by-resource resource-id)) (err ERR-LOAN-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get creation-fee) tx-sender authority-recipient))
    )
    (map-set loans next-id
      {
        resource-id: resource-id,
        lender: tx-sender,
        borrower: none,
        loan-duration: loan-duration,
        collateral-amount: collateral-amount,
        return-condition: return-condition,
        start-timestamp: block-height,
        end-timestamp: none,
        status: "offered",
        interest-rate: interest-rate,
        grace-period: grace-period,
        location: location,
        currency: currency,
        quantity: quantity,
        condition-hash: condition-hash
      }
    )
    (map-set loans-by-resource resource-id next-id)
    (var-set next-loan-id (+ next-id u1))
    (print { event: "lending-offer-created", id: next-id })
    (ok next-id)
  )
)

(define-public (accept-offer (loan-id uint) (provided-collateral uint))
  (let ((loan (map-get? loans loan-id)))
    (match loan
      l
        (begin
          (asserts! (is-eq (get status l) "offered") (err ERR-LOAN-NOT-ACTIVE))
          (asserts! (>= provided-collateral (get collateral-amount l)) (err ERR-INSUFFICIENT-COLLATERAL))
          (try! (stx-transfer? provided-collateral tx-sender (get lender l)))
          (map-set loans loan-id
            (merge l
              {
                borrower: (some tx-sender),
                start-timestamp: block-height,
                status: "active"
              }
            )
          )
          (print { event: "offer-accepted", id: loan-id })
          (ok true)
        )
      (err ERR-LOAN-NOT-FOUND)
    )
  )
)

(define-public (end-loan (loan-id uint) (returned-condition (buff 32)))
  (let ((loan (map-get? loans loan-id)))
    (match loan
      l
        (begin
          (asserts! (is-eq (get status l) "active") (err ERR-LOAN-NOT-ACTIVE))
          (asserts! (is-eq (unwrap! (get borrower l) (err ERR-INVALID-BORROWER)) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq returned-condition (get condition-hash l)) (err ERR-INVALID-CONDITION))
          (let ((end-time block-height))
            (asserts! (<= end-time (+ (get start-timestamp l) (get loan-duration l) (get grace-period l))) (err ERR-LOAN-EXPIRED))
          )
          (try! (stx-transfer? (get collateral-amount l) (get lender l) tx-sender))
          (map-set loans loan-id
            (merge l
              {
                end-timestamp: (some block-height),
                status: "completed"
              }
            )
          )
          (map-delete loans-by-resource (get resource-id l))
          (print { event: "loan-ended", id: loan-id })
          (ok true)
        )
      (err ERR-LOAN-NOT-FOUND)
    )
  )
)

(define-public (update-loan
  (loan-id uint)
  (update-duration uint)
  (update-collateral uint)
)
  (let ((loan (map-get? loans loan-id)))
    (match loan
      l
        (begin
          (asserts! (is-eq (get lender l) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status l) "offered") (err ERR-LOAN-NOT-ACTIVE))
          (try! (validate-loan-duration update-duration))
          (try! (validate-collateral-amount update-collateral))
          (map-set loans loan-id
            (merge l
              {
                loan-duration: update-duration,
                collateral-amount: update-collateral
              }
            )
          )
          (map-set loan-updates loan-id
            {
              update-duration: update-duration,
              update-collateral: update-collateral,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "loan-updated", id: loan-id })
          (ok true)
        )
      (err ERR-LOAN-NOT-FOUND)
    )
  )
)

(define-public (get-loan-count)
  (ok (var-get next-loan-id))
)

(define-public (check-loan-existence (resource-id uint))
  (ok (is-loan-active resource-id))
)