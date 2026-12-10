# Our Family Tree

A complete, production-ready interactive genealogy web application built with React, TypeScript, and Next.js.

## Features

### Interactive Family Tree
- Zoomable and pannable interactive graph visualization
- Support for 126+ individuals across 5 generations
- Distinct visual representations for marriages, parent-child, and sibling relationships
- Automatic graph layout using ELK.js
- Vertical and horizontal layout options
- Minimap navigation
- Fullscreen mode

### Individual Profiles
- Comprehensive personal information (name, nickname, dates, photos)
- Gender and living/deceased status
- Birthplace and residence
- Occupation and biography
- Family relationships (parents, siblings, spouses, children)
- Confirmed/unconfirmed status indicators

### Relationship Finder
- Select any two family members
- Automatically calculates and explains their relationship
- Visual path highlighting on the tree
- Supports complex relationships (cousins, half-siblings, etc.)

### Dashboard & Statistics
- Total family members count
- Living vs. deceased breakdown
- Generation distribution
- Family branches overview
- Marriage statistics
- Missing information alerts

### Search & Filters
- Real-time search by name or nickname
- Filter by family branch
- Quick navigation to any person

### Design
- Premium navy blue, ivory, and gold color scheme
- Light and dark mode support
- Responsive, mobile-first design
- Touch-friendly interface
- PWA support (installable on iOS, Android, desktop)

### Privacy & Security
- Supabase authentication required
- Role-based access control (admin, editor, viewer)
- Row-level security on all tables
- Private photo storage
- Edit history tracking

## Technology Stack

- **Frontend**: React 18, Next.js 15, TypeScript
- **Visualization**: React Flow, ELK.js
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage
- **Styling**: Tailwind CSS
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase account and project

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd family-tree
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` and add your Supabase credentials:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

4. Set up the database:

Go to your Supabase project SQL Editor and run the schema from `lib/supabase/schema.sql`. This will create:
- All required tables (individuals, relationships, photos, etc.)
- Row-level security policies
- Storage bucket for photos
- Indexes for performance

5. Seed the database (optional):

You can import the initial data from `data/family_tree_data.json` using Supabase's data import feature or by writing a seed script.

6. Run the development server:
```bash
npm run dev
```

7. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database Schema

### Core Tables

- **individuals**: Stores all family members with personal information
- **relationships**: Stores connections (marriage, parent-child, sibling)
- **photos**: Stores family photographs
- **user_profiles**: Stores user accounts with roles
- **edit_history**: Tracks all changes made to the family tree

### Relationship Types

- **marriage**: Links two spouses (person1_id, person2_id)
- **parent-child**: Links parent to child (parent_id, child_id)
- **sibling**: Links siblings (person1_id, person2_id)

## User Roles

- **admin**: Full access, can delete records
- **editor**: Can add and edit records
- **viewer**: Read-only access

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import the project in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Other Platforms

The app can be deployed to any platform that supports Next.js:
- Netlify
- AWS Amplify
- Railway
- Render
- Self-hosted with Docker

## PWA Installation

The app can be installed on:

### iOS (iPhone/iPad)
1. Open in Safari
2. Tap the Share button
3. Tap "Add to Home Screen"

### Android
1. Open in Chrome
2. Tap the menu (three dots)
3. Tap "Install app" or "Add to Home Screen"

### Desktop
1. Open in Chrome/Edge
2. Click the install icon in the address bar
3. Click "Install"

## Family Data Structure

The application uses a JSON structure for family data:

```json
{
  "individuals": [
    {
      "id": "p001",
      "fullName": "John Doe",
      "gender": "male",
      "dateOfBirth": "1980-01-15",
      "generation": 2,
      "branch": "Doe",
      ...
    }
  ],
  "relationships": [
    {
      "id": "r001",
      "type": "parent-child",
      "parentId": "p001",
      "childId": "p002",
      "confirmed": true
    }
  ]
}
```

## Important Relationship Rules

The application properly handles:

- **Multiple marriages**: A person can have multiple spouses
- **Half-siblings**: Siblings who share only one parent
- **Cousin marriages**: First cousins who married each other
- **Complex family structures**: Each person appears exactly once
- **Deceased status**: Special visual styling
- **Unconfirmed relationships**: Marked with indicators

### Example Cases in Our Data

- Yasmin Begum and Parveen Begum are biological sisters
- Mehrunnisa Mirza (Mehru) is both:
  - Daughter of Jalal Mirza
  - Wife of Farrukh Mirza (her uncle)
- Arsalan Mirza and Mehwish Begum are first cousins who married
- Waleed Mirza is paternal half-brother of Jalal, Nadeem, and Saleem

## Export Functionality

(To be implemented)

The app will support exporting:
- **PNG/SVG**: High-resolution images of the tree
- **PDF**: Printable documents (A4, A3, large format)
- **GEDCOM**: Standard genealogy format
- **JSON**: Complete data backup

## Future Enhancements

- Photo upload and management
- Event timeline (births, marriages, deaths)
- Family stories and memories
- Document attachments (certificates, letters)
- DNA connection indicators
- Collaborative editing
- Mobile apps (iOS/Android)
- Multi-language support
- Advanced search and filtering
- Family tree comparison
- Automatic duplicate detection
- Import from GEDCOM files

## Contributing

This is a private family application. Access is restricted to family members only.

## 🏗️ Architecture

### Current State: Private Family Tree MVP

The application currently functions as a private family tree with single owner access and simple data model.

### Future-Ready: Global Genealogy Network

**The architecture has been redesigned from the ground up to support evolution into a privacy-first, globally scalable genealogy social network.**

#### Key Architectural Principles

1. **User Accounts ≠ Genealogy Profiles**
   - Separate authentication from family history
   - One person can have account, profile, both, or neither

2. **Global Individual Identity**
   - Every person gets ONE globally unique UUID
   - Never duplicated across all trees worldwide
   - Multiple trees reference same individuals

3. **Family Trees as Views**
   - Trees are curated views of global relationship graph
   - Not isolated databases
   - Single source of truth

4. **Privacy by Default**
   - Living unclaimed: ALWAYS private
   - Deceased verified: Can be public (with consent)
   - Granular field-level permissions

#### New Schema Capabilities

The global schema (see `lib/supabase/global-schema.sql`) supports:

✅ Globally unique IDs  
✅ User/profile separation  
✅ Profile claiming system  
✅ Collaborative contributions  
✅ Relationship verification  
✅ Granular permissions  
✅ Duplicate detection  
✅ Complete audit trail  
✅ Scalable to millions  

#### Privacy Enforcement

**Database-level security (Row-Level Security):**
- Living people NEVER exposed without consent
- Search cannot leak private information  
- Relationship paths validated for visibility
- All access logged

#### Migration Path

The MVP can migrate to global architecture **without downtime**:
1. New schema deploys alongside existing
2. Data migrated gradually
3. Features enabled incrementally
4. Rollback plan ready

**See**: `MIGRATION.md` for complete guide

#### Documentation

- **ARCHITECTURE.md** - Complete system design
- **MIGRATION.md** - Step-by-step migration
- **global-schema.sql** - Full database schema

**The existing family dataset will NEVER be made public without explicit owner consent.**

## 🔒 Privacy & Security

### Critical Security Features

This application implements **5-layer defense in depth**:

1. **Database Layer (PostgreSQL RLS)** - Cannot be bypassed by application code
2. **API Middleware** - Rate limiting, authorization, threat detection
3. **Business Logic** - Privacy-safe functions and path validation
4. **Application Layer** - Frontend guards and conditional rendering
5. **Monitoring** - Audit logging, security alerts, automated testing

### Non-Negotiable Rules

**Living Unclaimed = ALWAYS PRIVATE**  
Database-enforced. No application code can override.

**Minors = NEVER PUBLICLY DISCOVERABLE**  
Protected with guardian account system. Auto-expires at age 18.

**Relationship Discovery = FULLY PRIVATE**  
Never reveals hidden individuals, path lengths, or intermediates.

### Compliance

- ✅ **GDPR**: Data export, correction, deletion, consent management
- ✅ **CCPA**: Right to know, delete, opt-out
- ✅ **Privacy by Design**: Security built into architecture
- ✅ **Complete Audit Trail**: 7-year retention, immutable logs

### Never Do This

- ❌ Share credentials publicly
- ❌ Commit real family data to public repositories
- ❌ Expose the database publicly
- ❌ Share private URLs or screenshots
- ❌ Deploy without running privacy tests
- ❌ Use real family data for demos (use synthetic data generator)

### Documentation

- **[SECURITY.md](./SECURITY.md)** - Complete security guide (1,000+ lines)
- **[PRIVACY_IMPLEMENTATION_SUMMARY.md](./PRIVACY_IMPLEMENTATION_SUMMARY.md)** - Implementation status
- **[privacy-security-extension.sql](./lib/supabase/privacy-security-extension.sql)** - Database schema
- **[privacy-security.test.ts](./tests/privacy-security.test.ts)** - Automated tests (50+ cases)

## Support

For technical support or questions, contact the family administrator.

## License

Private - All Rights Reserved

---

Built with ❤️ for the entire extended family.
