# B2B Barter Exchange Portal (MERN)

A full-stack B2B barter marketplace built with the MERN stack (MongoDB, Express.js, React.js, Node.js). This platform allows businesses to list surplus inventory and propose trade deals without direct monetary transactions.

## 🚀 Features

- **User Authentication**: Secure Login/Register with JWT and Role-Based Access Control (RBAC).
- **Inventory Management**: Create, Read, Update, and Delete (CRUD) listings with image support.
- **Marketplace**: Browse and search listings with filtering (Category, Search text).
- **Trade System**:
  - Compare your inventory with a requested item, starting with the closest estimated values.
  - Open pending, accepted or completed trades from the dashboard.
  - Search the trade inbox by partner, item or message and filter by direction and status.
  - Confirm receipt separately for each business.
- **Private chat** — Open **Chat** in the trade inbox to negotiate a pending offer or arrange an accepted exchange. The two participants can read their conversation after the trade closes.
- **Business reviews** — After completion, each partner can post one rating from 1 to 5 stars and an optional comment. Select a rating in the marketplace, listing details or inbox to read reviews.
- **Responsive UI**: Modern design using Tailwind CSS.

## 📸 Screenshots

| Landing Page | Marketplace |
|:---:|:---:|
| ![Landing](./screenshots/home.png) | ![Marketplace](./screenshots/marketplace.png) |

| Login | Register |
|:---:|:---:|
| ![Login](./screenshots/login.png) | ![Register](./screenshots/register.png) |

| Listing Details | Create Listing |
|:---:|:---:|
| ![Details](./screenshots/listing_details.png) | ![Create](./screenshots/create_listing.png) |


## 🛠 Tech Stack

- **Frontend**: React.js, Vite, Tailwind CSS, Context API.
- **Backend**: Node.js, Express.js.
- **Database**: MongoDB (Mongoose ODM).
- **Validation**: Joi (Server-side).

## 🏗 System Architecture

The application follows a standard **MERN Stack (3-Tier)** architecture:

```mermaid
graph TD
    Client["React Client (Vite)"] <-->|"REST API / JSON"| Server["Express Server"]
    Server <-->|"Mongoose ODM"| DB[("MongoDB")]
    
    subgraph Frontend
    Client
    end
    
    subgraph Backend
    Server
    DB
    end
```

## 📚 Documentation

### 1. Software Requirements Specification (SRS)
#### 1.1 Purpose
The purpose of this document is to define the requirements for the B2B Barter Exchange Portal, a web-based marketplace allowing businesses to list surplus inventory and exchange goods or services without direct monetary transactions.

#### 1.2 Scope
The application will be a full-stack web application using the MERN stack (MongoDB, Express.js, React.js, Node.js). It will facilitate user registration, inventory listing, trade proposal creation, and transaction history tracking.

#### 2. General Description
**Product Perspective**: This is a standalone web application accessible via modern web browsers. It consists of a React.js frontend and a Node.js/Express.js backend connecting to a MongoDB database.

**User Classes**:
- **Guest**: Can view public listings.
- **Registered Business User**: Can list items, propose trades, and view history.
- **Admin**: Can manage users, moderate listings, and resolve disputes.

#### 3. Functional Requirements
**Authentication & Authorization**:
- **Registration/Login**: Users can sign up and log in using email/password.
- **JWT Authentication**: Secure stateless authentication using JSON Web Tokens.
- **RBAC**: Middleware to differentiate between 'User' and 'Admin' roles.

**Inventory Management**:
- **Create Listing**: Users can add items with details (title, description, category, value, images).
- **Read Listings**: Paginated view of available items with text search.
- **Update/Delete**: Full CRUD capabilities for item owners.

**Trade/Exchange Mechanism**:
- **Propose Trade**: User A proposes an item in exchange for User B's item.
- The recipient can accept or reject a pending offer. The sender can withdraw it.
- Acceptance reserves both listings. Either business can cancel before the first receipt confirmation.
- Each business selects **Confirm receipt** after receiving its item. The second confirmation completes the trade and cancels other pending offers for either listing.

**Transaction History**:
- **Logs**: Immutable record of completed trades.
- **Dashboard**: View past trades and active proposals.
- **Inbox**: Chat and trade updates arrive through an authenticated event stream. Search covers partners, item titles, proposal notes and the most recent chat message.

#### 4. Non-Functional Requirements
- **Performance**: Server-side pagination, React code-splitting.
- **Security**: Bcrypt password hashing, Joi input validation, Helmet for security headers.
- **Usability**: Responsive design with Tailwind CSS.

---

### 2. System Design Document (SDD)

#### System Architecture
The system follows a classic **3-Tier Architecture** (MERN Stack).

**1. Presentation Layer (Client)**: React.js SPA handling UI and API consumption.
**2. Application Layer (Server)**: Node.js + Express.js handling business logic and routing.
**3. Data Layer (Database)**: MongoDB storing JSON-like documents.

#### Database Schema Design
**Users Collection**
- `username`, `email` (Unique)
- `passwordHash` (Bcrypt)
- `role` ('user', 'admin')

**Listings Collection**
- `owner` (Ref: User)
- `title`, `description`, `category`
- `status` ('available', 'pending', 'traded')
- `images` (Array of URLs)

**Trades Collection**
- `initiator`, `receiver` (Ref: User)
- `listingInitiator`, `listingReceiver` (Ref: Listing)
- `status` ('pending', 'accepted', 'rejected', 'completed', 'cancelled')
- `message` (String)
- `confirmedBy` (Array of User IDs)

#### API Design (RESTful)
**Auth Routes**
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

**Listing Routes**
- `POST /api/listings` (Create)
- `GET /api/listings` (Read All)
- `GET /api/listings/mine/available` (Available inventory for the signed-in business)
- `GET /api/listings/:id` (Read One)
- `PUT /api/listings/:id` (Update)
- `DELETE /api/listings/:id` (Delete)

**Trade Routes**
- `POST /api/trades` (Propose)
- `GET /api/trades` (Inbox and history)
- `GET /api/trades/summary` (Dashboard counts)
- `GET /api/trades/events` (Authenticated server-sent events for inbox updates)
- `GET /api/trades/:id/messages` and `POST /api/trades/:id/messages` (Private history and new messages)
- `POST /api/trades/:id/reviews` (Rate the other participant after completion)
- `GET /api/trades/reviews/:business` (Reviews for a business ID)
- `PUT /api/trades/:id` accepts a JSON `status` of `accepted`, `rejected`, `cancelled` or `completed`. Sending `completed` records the caller's confirmation. Check the returned status to see if both parties have confirmed.

#### Security Strategy
- **JWT**: Stateless session management.
- **Validation**: Joi middleware for rigorous input checking.
- **Indexing**: Text indexes on listing titles for performant search.

## 📊 Engineering Diagrams

### 1. Unified Modeling Language (UML) Diagrams

#### Use Case Diagram
Visualizes the interactions between actors (Users, Admins) and the system.

```mermaid
graph TD
    User((User))
    Admin((Admin))
    
    subgraph "Barter Portal System"
        Reg[Register/Login]
        View[View Marketplace]
        List[Manage Inventory]
        Trade[Propose/Manage Trades]
        Profile[Manage Profile]
        Mod[Moderate Content]
        Users[Manage Users]
    end
    
    User --> Reg
    User --> View
    User --> List
    User --> Trade
    User --> Profile
    
    Admin --> Reg
    Admin --> View
    Admin --> Mod
    Admin --> Users
```

#### Sequence Diagram (Trade Lifecycle)
Details the step-by-step flow of a trade proposal and acceptance.

```mermaid
sequenceDiagram
    actor Init as Initiator
    participant UI as Frontend
    participant API as Backend API
    participant DB as MongoDB
    actor Rec as Receiver

    Note over Init, Rec: Trade Proposal Phase
    Init->>UI: Select Item & Propose Trade
    UI->>API: POST /api/trades
    API->>DB: Save Trade (Status: Pending)
    DB-->>API: Acknowledge
    API-->>UI: Trade Created
    
    Note over Rec: Notification/View Phase
    Rec->>UI: View Trade History
    UI->>API: GET /api/trades
    API->>DB: Fetch Pending Trades
    DB-->>API: Return Trade List
    API-->>UI: Display Proposals
    
    Note over Init, Rec: Resolution Phase
    Rec->>UI: Click "Accept"
    UI->>API: PUT /api/trades/:id (accepted)
    API->>DB: Reserve both listings and accept trade
    loop Each business confirms receipt
        UI->>API: PUT /api/trades/:id (completed)
        API->>DB: Record confirmation for signed-in participant
    end
    API->>DB: Mark both listings traded and cancel competing proposals
    API-->>UI: Trade completed
```

### 2. Data Models & Flow

#### Entity Relationship Diagram (ERD)
Illustrates the schema relationships between Users, Listings, and Trades.

```mermaid
erDiagram
    USER ||--o{ LISTING : "owns"
    USER ||--o{ TRADE : "initiates"
    USER ||--o{ TRADE : "receives"
    
    LISTING ||--o{ TRADE : "is_offered_in"
    LISTING ||--o{ TRADE : "is_requested_in"

    USER {
        ObjectId _id
        string username
        string email
        string password
    }
    
    LISTING {
        ObjectId _id
        string title
        string category
        string status
        number value
        ObjectId owner_id
    }
    
    TRADE {
        ObjectId _id
        ObjectId initiator_id
        ObjectId receiver_id
        ObjectId listing_init_id
        ObjectId listing_recv_id
        string status
        date createdAt
    }
```

#### Data Flow Diagram (DFD Level 0)
Shows the high-level flow of data through the system.

```mermaid
graph LR
    User[User] -- " Credentials " --> Auth[Authentication Process]
    Auth -- " Token " --> User
    
    User -- " Listing Details " --> Inv[Inventory Management]
    Inv -- " Search Query " --> DB[(Database)]
    DB -- " Listing Data " --> Inv
    
    User -- " Trade Proposal " --> Trade[Trade System]
    Trade -- " Update Status " --> DB
    DB -- " History/Status " --> Trade
    Trade -- " Notification " --> User
```

## 📦 Installation & Run

### Prerequisites
- Node.js (v22.12+)
- MongoDB (Running locally or a Cloud URI)

### 1. Backend Setup
```bash
cd server
npm install
# Create a .env file based on strict requirements or use default:
# PORT=5001
# MONGO_URI=mongodb://localhost:27017/barter-app
# JWT_SECRET=your_secret_key
npm run dev
```

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev
```

The frontend uses `http://localhost:5001/api` by default. Set `VITE_API_URL` in `client/.env` if your API runs elsewhere.

For a local walkthrough, sign in to separate browser profiles as two businesses and propose a trade. Open **Trade inbox → Chat** in both sessions. Accept the proposal and confirm receipt from each account to unlock the review form.

MongoDB stores messages and reviews. Live updates currently run within one API process. Multiple API instances would need a shared event broker to deliver updates across instances.

### Verification

Run `npm test` in `server` with MongoDB listening on `127.0.0.1:27017`. Set `TEST_MONGO_PORT` to use another local port. The tests use a randomly named temporary database and remove it afterward. Run `npm run lint` and `npm run build` in `client` to check the frontend.

## 🤝 Contributing
Self-project for portfolio/learning purposes.

## 📄 License
MIT

## Business workspace features

- **Inventory** shows your available, reserved and traded items, with search, editing and deletion of available listings.
- **Notifications** stores proposal, message and trade updates with unread counts. The bell refreshes every 15 seconds and when opened. Selecting a notification opens its trade.
- **Wishlist** saves other businesses' listings to your account.
- **Marketplace filters** support literal keyword search, category, condition, city or region, value range, sorting and pagination. Filter state is kept in the URL.
- **Business profiles** include company name, industry, location, website, description, reviews and available listings. Use **My profile** to edit your own.
- **Counteroffers** let the recipient of a pending offer replace their side with a different available item they own. The other business becomes the recipient and decides whether to accept. Existing offered bundles remain intact on the other side. The inbox keeps counteroffer history.
- **Admin dashboard** allows existing administrators to suspend or restore standard accounts, hide or restore listings, and resolve listing reports. Users can report a listing from its detail page.

New registrations always create standard accounts. Admin access must be assigned by the database operator to an existing account. Existing administrator accounts keep their role. Hidden listings cannot be discovered or accepted in new trades. Existing accepted trades retain their history and completion flow.

The medium-priority features are implemented.

- Trades support up to 10 items on each side, with bundle totals and reservations for every item.
- Listing photos can be uploaded as JPEG, PNG or WebP images up to 2 MB. Images are stored in MongoDB.
- Wanted listings collect requests and responses from businesses with available inventory.
- Recommendations use open wanted categories, location, mutual category needs and estimated value similarity. The page explains the matching factors and considers the newest 200 eligible listings.
- Accepted trades can have a pickup or delivery schedule proposed by either partner and confirmed by the other. Times display in the viewer's local timezone. This coordinates delivery and does not book a shipping provider.
- Proposals can have an optional deadline. Expiry is checked on trade requests and every minute while the API is running. Accepted trades do not expire.
- Accepted or completed trades can have one dispute with up to three private evidence images. Participants track the case and administrators record a resolution. Resolution does not automatically change inventory or reverse a completed exchange.
- Businesses can submit a registration number and private document image for portal administrator review. An approval displays a verified badge. This is a manual portal review.
- Analytics shows account trade counts, inventory states, estimated values exchanged and completed trades by month. CSV exports contain only the current business's trades. Historical deleted listings may have missing values.

### Additional API routes

| Route | Purpose |
| --- | --- |
| `GET /api/listings/mine` | Current business's inventory |
| `GET /api/notifications` | Latest 50 notifications and total unread count |
| `PUT /api/notifications/read` | Mark all notifications read |
| `PUT /api/notifications/:id/read` | Mark one notification read |
| `GET /api/wishlist` | Saved listings |
| `PUT /api/wishlist/:id` | Save a listing |
| `DELETE /api/wishlist/:id` | Remove a saved listing |
| `GET /api/businesses/:id` | Business profile and available inventory |
| `PUT /api/businesses/me` | Update your profile fields |
| `POST /api/trades/:id/counteroffer` | Send a replacement `listingId` and optional `message` |
| `POST /api/listings/:id/report` | Submit a listing report with a `reason` |
| `GET /api/admin/:collection` | Paginated users, listings or reports |
| `PUT /api/admin/:collection/:id` | Update suspension, visibility or report resolution |

Marketplace query parameters include `search`, `category`, `condition`, `location`, `minValue`, `maxValue`, `sort`, `page` and `limit`. Sort values are `newest`, `oldest`, `valueAsc` and `valueDesc`.
