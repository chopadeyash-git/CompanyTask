# Software Design Document (SDD)
## B2B Barter Exchange Portal

### 1. System Architecture
The system follows a classic **3-Tier Architecture** (MERN Stack):

1.  **Presentation Layer (Client)**: React.js SPA (Single Page Application). Handles UI, user interaction, and API consumption.
2.  **Application Layer (Server)**: Node.js + Express.js. Handles business logic, authentication, and REST API routing.
3.  **Data Layer (Database)**: MongoDB. Stores JSON-like documents for users, products, and transactions.

```mermaid
graph TD
    Client[React Client] <-->|JSON/HTTPS| API[Express Server]
    API <-->|Mongoose ODM| DB[(MongoDB)]
```

### 2. Database Schema Design
We will use Mongoose schemas to define the data models.

#### 2.1 Users Collection
Stores user profile and authentication info.
- `_id`: ObjectId
- `username`: String (Unique)
- `email`: String (Unique)
- `passwordHash`: String (Bcrypt)
- `role`: Enum ['user', 'admin']
- `createdAt`: Date

#### 2.2 Listings Collection
Represents items available for trade.
- `_id`: ObjectId
- `owner`: ObjectId (Ref: User)
- `title`: String
- `description`: String
- `category`: String
- `estimatedValue`: Number
- `status`: Enum ['available', 'pending', 'traded']
- `images`: [String] (URLs)
- `createdAt`: Date

#### 2.3 Transactions/Trades Collection
Tracks trade proposals and their statuses.
- `_id`: ObjectId
- `initiator`: ObjectId (Ref: User)
- `receiver`: ObjectId (Ref: User)
- `listingInitiator`: ObjectId (Ref: Listing)
- `listingReceiver`: ObjectId (Ref: Listing)
- `status`: Enum ['pending', 'accepted', 'rejected', 'completed', 'cancelled']
- `message`: Optional proposal text
- `confirmedBy`: User IDs of participants who confirmed receipt
- `updatedAt`: Date

#### 2.4 Messages and reviews
Each message stores the trade ID, sender ID, text and creation time. The message index orders each trade's history by descending document ID.

Each review stores the trade, author, reviewed business, stars, optional comment and creation time. A unique index on trade and author prevents duplicate reviews. The API derives the reviewed business from the completed trade and computes averages from stored reviews.

### 3. API Design (RESTful)

#### 3.1 Auth Routes
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and receive JWT
- `GET /api/auth/me` - Get current user profile (Protected)

#### 3.2 Listing Routes
- `POST /api/listings` - Create a new listing (Protected)
- `GET /api/listings` - Get all listings (Pagination, Filters)
- `GET /api/listings/mine/available` - Get available items owned by the current user
- `GET /api/listings/:id` - Get specific listing details
- `PUT /api/listings/:id` - Update listing (Owner only)
- `DELETE /api/listings/:id` - Delete listing (Owner only)

#### 3.3 Trade Routes
- `POST /api/trades` - Propose a new trade (Protected)
- `GET /api/trades` - Get user's trades (History/Pending)
- `GET /api/trades/summary` - Count pending offers received and sent, accepted trades and completed trades
- `GET /api/trades/events` - Stream inbox refresh signals to the signed-in user. The client reconnects and fetches the current inbox after a disconnect.
- `GET /api/trades/:id/messages` - Return the latest 40 messages, newest first
- `POST /api/trades/:id/messages` - Send a message with a `text` field
- `POST /api/trades/:id/reviews` - Submit `stars` and an optional `comment`
- `GET /api/trades/reviews/:business` - Return the latest 10 reviews, newest first
- `PUT /api/trades/:id` - Set `status` to `accepted`, `rejected`, `cancelled` or `completed`. The last option confirms receipt for the signed-in participant. Both confirmations are required for completion.

For older messages or reviews, pass the last returned document ID as `before` while `hasMore` is true.

### 4. Component Design (Frontend)

#### 4.1 Key Page Components
- `LoginPage`, `RegisterPage`: Auth forms.
- `Dashboard`: Overview of user's listings and active trades.
- `Marketplace`: Grid view of all active listings with search.
- `ListingDetails`: Single item view with "Propose Trade" button.
- `TradeHistory`: Searchable trade inbox with direction and status filters.

#### 4.2 Reusable Components
- `Navbar`: Navigation and user state.
- `ListingCard`: Thumbnail view of an item.
- `PaginationControl`: For navigating lists.
- `ProtectedRoute`: HOC to guard routes requiring login.
- `StatusBadge`: Visual indicator for trade/item status.

### 5. Security & Performance Strategy
- **JWT Handling**: Stored in `localStorage` or `HttpOnly` cookies (MVP: localStorage).
- **Validation**: Joi middleware for all `POST/PUT` bodies.
- **Indexing**: MongoDB Text index on `title` and `description` for search. Compound index on `status` and `createdAt` for listing queries.

### 6. Business workspace extensions

Notifications store a recipient, trade reference, text and read state. Wishlists use a unique user and listing pair. Profiles extend the user record with company, industry, location, biography and website fields. Listing reports use a unique reporter and listing pair and record the administrator who resolves them.

Marketplace filtering happens before pagination, with stable sorting by document ID as a tie-breaker. Inventory and account collections derive ownership from the authenticated user.

Counteroffers update the current trade using a version condition. They swap the initiator and receiver, substitute the offered listing and append a history entry. Acceptance also checks the version before committing the reservation.

Admin routes check the stored user role on each request. Public registration only permits standard users. Account suspension is checked by authentication middleware, and hidden listings are excluded from discovery and new trade acceptance.


### 7. Trade and business extensions

Trade documents retain the original primary listing fields for compatibility and add item arrays for each side. Reservation, cancellation and completion operate on all items. Counteroffers replace one side and preserve the other side's bundle.

Schedules store the proposed date, method, address, notes, proposing user and revision. The other participant confirms that revision. Expiry uses an indexed pending-status and deadline query, with conditional updates so accepted offers cannot be expired.

Images are stored as MongoDB buffers with a detected image type, owner and privacy flag. Disputes refer to a trade, opening participant and private image evidence. Verification records reference the business and private document and track the administrator's review decision.

Recommendations rank eligible available listings using wanted categories, location, mutual needs and estimated value similarity. Analytics scopes trade and inventory queries to the authenticated business and escapes CSV cells.

### Additional endpoints

| Endpoint | Purpose |
| --- | --- |
| `POST /api/media` | Upload base64 image data with an optional private flag |
| `GET /api/media/:id` | Serve image with access checks for private documents |
| `GET /api/wanted` | List open requests or the current user's requests with mine=true |
| `POST /api/wanted` | Publish a request |
| `POST /api/wanted/:id/respond` | Offer an owned listing |
| `PUT /api/wanted/:id/close` | Close an owned request |
| `GET /api/recommendations` | Explain and rank matching inventory |
| `PUT /api/trades/:id/schedule` | Propose pickup or delivery details |
| `PUT /api/trades/:id/schedule/confirm` | Confirm the proposed revision |
| `GET, POST /api/trades/:id/dispute` | Track or open a case |
| `GET, POST /api/verification/me` | Track or submit verification |
| `GET /api/analytics` | Account metrics |
| `GET /api/analytics/export` | Account trade CSV |

The existing administrator collection routes also support disputes and verifications.
