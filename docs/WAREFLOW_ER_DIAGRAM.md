# WareFlow WMS — Entity Relationship Diagram

This diagram is derived from the current Mongoose models in `backend/model/`. It is split by domain so the relationships remain readable. The `ER` entities below represent persisted collections; embedded workflow fields are shown inside their parent document.

## 1. Company, membership, and warehouse structure

```mermaid
erDiagram
    USER ||--o{ COMPANY_MEMBERSHIP : has_membership
    COMPANY ||--o{ COMPANY_MEMBERSHIP : has_members
    COMPANY_MEMBERSHIP }o--o{ WAREHOUSE : assigns_access
    COMPANY ||--o{ WAREHOUSE : operates
    WAREHOUSE ||--o{ LOCATION : contains
    USER ||--o{ AUDIT_LOG : performs
    USER o|--o{ AUDIT_LOG : is_target_of
    COMPANY o|--o{ AUDIT_LOG : scopes
    WAREHOUSE o|--o{ AUDIT_LOG : scopes

    USER {
        ObjectId _id PK
        string name
        string email UK
        string role
        string accountStatus
        date deletedAt
    }
    COMPANY {
        ObjectId _id PK
        string name
        string slug UK
        string status
        ObjectId applicantUserId FK
        ObjectId reviewedBy FK
        ObjectId subscriptionId
        object settings
    }
    COMPANY_MEMBERSHIP {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId companyId FK
        string role
        string status
        ObjectId_array assignedWarehouseIds
        object_array permissionOverrides
        number revision
    }
    WAREHOUSE {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        string name
        string code
        boolean active
    }
    LOCATION {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouse FK
        string fullName
        string status
        ObjectId_array palletId
        number maxSize
    }
    AUDIT_LOG {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId actor FK
        ObjectId targetUser FK
        string action
        object details
        date createdAt
    }
```

## 2. Catalog and inventory

```mermaid
erDiagram
    COMPANY ||--o{ CATEGORY : defines
    COMPANY ||--o{ ITEM : catalogs
    COMPANY ||--o{ SUPPLIER : works_with
    CATEGORY o|--o{ ITEM : classifies
    ITEM }o--o{ SUPPLIER : supplied_by
    COMPANY ||--o{ PALLET : owns_stock
    WAREHOUSE ||--o{ PALLET : stores
    ITEM o|--o{ PALLET : identifies
    WAREHOUSE ||--o{ LOCATION : contains
    LOCATION }o--o{ PALLET : lists
    COMPANY ||--o{ INVENTORY_OPERATION : records
    ORDER o|--o{ INVENTORY_OPERATION : may_reference
    PALLET ||--o{ INVENTORY_OPERATION : appears_in_movements

    CATEGORY {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        string name
    }
    SUPPLIER {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        string name
        string email
        boolean active
    }
    ITEM {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        ObjectId category FK
        ObjectId_array suppliers
        string skuNumber
        string name
        number reorderLevel
    }
    PALLET {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId ownerId FK
        ObjectId item FK
        string skuNumber
        number cont
        number contAvailable
        number contReserved
        number contPicked
        number contQuarantined
        embedded_array movementLog
    }
    INVENTORY_OPERATION {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        ObjectId orderId FK
        string requestKey
        string requestHash
        string type
        number quantity
        embedded_array movements
    }
    ORDER {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        string status
    }
```

## 3. Purchase, receiving, inspection, and putaway

```mermaid
erDiagram
    COMPANY ||--o{ PURCHASE_ORDER : places
    WAREHOUSE ||--o{ PURCHASE_ORDER : destination_for
    SUPPLIER ||--o{ PURCHASE_ORDER : receives_order
    USER ||--o{ PURCHASE_ORDER : creates
    USER o|--o{ PURCHASE_ORDER : submits
    ITEM ||--o{ PURCHASE_ORDER : appears_on_lines
    PURCHASE_ORDER ||--o{ GOODS_RECEIPT : received_against
    COMPANY ||--o{ GOODS_RECEIPT : owns
    WAREHOUSE ||--o{ GOODS_RECEIPT : receives_at
    SUPPLIER ||--o{ GOODS_RECEIPT : supplies
    USER ||--o{ GOODS_RECEIPT : receives
    ITEM ||--o{ GOODS_RECEIPT : appears_on_lines
    PALLET ||--o{ GOODS_RECEIPT : receipt_pallet
    GOODS_RECEIPT ||--o{ PUTAWAY : put_away_from
    COMPANY ||--o{ PUTAWAY : owns
    WAREHOUSE ||--o{ PUTAWAY : occurs_in
    LOCATION ||--o{ PUTAWAY : destination
    PALLET ||--o{ PUTAWAY : source_or_destination
    USER ||--o{ PUTAWAY : completes

    PURCHASE_ORDER {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId supplierId FK
        ObjectId ownerId FK
        ObjectId createdBy FK
        ObjectId submittedBy FK
        string reference
        string status
        embedded_array lines
        number revision
    }
    GOODS_RECEIPT {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId purchaseOrderId FK
        ObjectId supplierId FK
        ObjectId receivedBy FK
        string reference
        string requestKey
        string status
        embedded_array lines
    }
    PUTAWAY {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId goodsReceiptId FK
        ObjectId goodsReceiptLineId
        ObjectId sourcePalletId FK
        ObjectId destinationPalletId FK
        ObjectId locationId FK
        string requestKey
        number quantity
        ObjectId completedBy FK
    }
```

## 4. Customer orders and outbound fulfillment

```mermaid
erDiagram
    COMPANY ||--o{ CUSTOMER : serves
    COMPANY ||--o{ ORDER : owns
    CUSTOMER o|--o{ ORDER : places
    WAREHOUSE ||--o{ ORDER : fulfills
    USER o|--o{ ORDER : assigned_picker
    ITEM ||--o{ ORDER : appears_on_lines
    PALLET ||--o{ ORDER : allocated_from
    ORDER ||--o{ TICKET : references_tickets
    COMPANY ||--o{ TICKET : owns
    WAREHOUSE ||--o{ TICKET : picks_in
    CUSTOMER o|--o{ TICKET : references
    TICKET ||--o{ PRODUCT : has_legacy_fulfillment_rows
    ORDER ||--o{ SHIPMENT : ships_as
    COMPANY ||--o{ SHIPMENT : owns
    WAREHOUSE ||--o{ SHIPMENT : dispatches_from
    USER ||--o{ SHIPMENT : dispatches

    CUSTOMER {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId ownerId FK
        string name
        string email
        boolean active
    }
    ORDER {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId ownerId FK
        ObjectId customerId FK
        ObjectId assignedPickerId FK
        ObjectId_array ticketsId
        string reference
        string status
        embedded_array lines
        embedded_array packages
        string dispatchKey
        number revision
    }
    TICKET {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId ownerId FK
        ObjectId customerId FK
        ObjectId_array products
        string status
    }
    PRODUCT {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId ownerId FK
        ObjectId ticketId FK
        string sku_number
        number cont
    }
    SHIPMENT {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId warehouseId FK
        ObjectId orderId FK
        ObjectId dispatchedBy FK
        string reference
        string status
        date dispatchedAt
        date deliveredAt
    }
```

## Notes

- `||` means one, `o|` zero-or-one, and `o{` / `}o` zero-or-many. Lines show application-level references; MongoDB does not enforce relational foreign keys.
- Fields marked `PK` are document IDs. `FK` marks an ObjectId reference defined by a Mongoose `ref`. `UK` denotes a unique value/index. `_array` indicates an array field.
- PO lines, GRN lines, order lines, allocations, packages, package lines, pallet movement-log entries, and inventory operation movement details are embedded subdocuments, not separate collections. Their fields are summarized under their parent model.
- `Item` is the catalog model stored in `items`; `Product` is a separate legacy fulfillment model stored in `products`.
- `Location.palletId` is an array of pallet IDs. `Pallet.location` is a string label, not an ObjectId reference. `Putaway.goodsReceiptLineId` points to an embedded GRN line and therefore has no Mongoose `ref`.
- `CompanyMembership.assignedWarehouseIds` is an array of warehouse IDs. Application authorization must ensure assignments belong to the same company.
- `Company.subscriptionId` references a `subscriptions` collection, but no Subscription model exists in this repository, so it is not drawn as an implemented entity.
- Many operational records retain `ownerId` for legacy compatibility. In company mode, access is based on authenticated company membership and company/warehouse scope.
