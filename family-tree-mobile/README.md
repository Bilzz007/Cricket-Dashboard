# Our Family Tree Mobile App

A native iOS and Android mobile application for exploring and managing your family tree on the go.

## Features

### ✅ Completed Features

- **📱 Native Mobile Experience**: Built with React Native and Expo for iOS and Android
- **🏠 Home Dashboard**: Quick overview with family statistics and recent updates
- **🌳 Family Tree View**: Browse family members organized by generation
- **👤 Individual Profiles**: Detailed profiles with photos, relationships, and biography
- **🔍 Smart Search**: Real-time search by name or nickname
- **📊 Statistics Dashboard**: Visual insights into family demographics
- **🔗 Relationship Finder**: Discover how any two family members are related
- **⚙️ Settings**: Customize app appearance and manage data
- **🌙 Dark Mode**: Automatic light/dark theme support
- **📲 Offline Support**: View cached family data without internet

## Technology Stack

- **Framework**: React Native with Expo SDK 51
- **Language**: TypeScript
- **Navigation**: React Navigation (Drawer + Stack)
- **State**: React Hooks
- **Backend**: Supabase (PostgreSQL)
- **Styling**: React Native StyleSheet
- **Icons**: Lucide React Native

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Expo CLI: `npm install -g expo-cli`
- iOS Simulator (macOS) or Android Emulator
- Expo Go app on your phone (for testing)

### Installation

1. Navigate to the mobile app directory:
```bash
cd family-tree-mobile
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your Supabase credentials:
```
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Running the App

#### On Physical Device (Easiest)

1. Install Expo Go app on your phone:
   - iOS: https://apps.apple.com/app/expo-go/id982107779
   - Android: https://play.google.com/store/apps/details?id=host.exp.exponent

2. Start the development server:
```bash
npm start
```

3. Scan the QR code with:
   - iOS: Camera app
   - Android: Expo Go app

#### On iOS Simulator (macOS only)

```bash
npm run ios
```

#### On Android Emulator

```bash
npm run android
```

#### On Web Browser

```bash
npm run web
```

## Project Structure

```
family-tree-mobile/
├── src/
│   ├── data/
│   │   └── family_tree_data.json    # Family data
│   ├── lib/
│   │   ├── supabase.ts              # Supabase client
│   │   └── relationship-calculator.ts # Relationship logic
│   ├── navigation/
│   │   └── AppNavigator.tsx         # Navigation setup
│   ├── screens/
│   │   ├── HomeScreen.tsx           # Main dashboard
│   │   ├── TreeScreen.tsx           # Family tree view
│   │   ├── ProfileScreen.tsx        # Individual profile
│   │   ├── DashboardScreen.tsx      # Statistics
│   │   ├── SearchScreen.tsx         # Search interface
│   │   ├── RelationshipFinderScreen.tsx # Relationship tool
│   │   └── SettingsScreen.tsx       # App settings
│   ├── types/
│   │   └── types.ts                 # TypeScript definitions
│   └── utils/
│       └── colors.ts                # Theme colors
├── App.tsx                          # App entry point
├── app.json                         # Expo configuration
└── package.json                     # Dependencies
```

## Screens

### 1. Home Screen
- Family statistics cards (total, living, deceased, generations)
- Quick action buttons
- Family branches overview

### 2. Tree Screen
- View by generation or all members
- Beautiful person cards with avatars
- Status indicators for deceased members
- One-tap to view full profile

### 3. Profile Screen
- Full personal information
- Birth/death dates and age calculation
- Location and occupation
- Biography
- Clickable family relationships (parents, siblings, spouses, children)

### 4. Dashboard Screen
- Total family members
- Living vs deceased breakdown with progress bars
- Family branches with member counts
- Generation distribution charts

### 5. Search Screen
- Real-time search filtering
- Results count
- Quick profile access

### 6. Relationship Finder
- Select two family members
- Automatic relationship calculation
- Visual path display
- Human-readable relationship descriptions

### 7. Settings Screen
- Dark mode toggle
- Notification preferences
- Data sync options
- App information

## Development from Mobile

You can develop this app directly on your mobile device using:

### Option 1: Expo Go + Expo Snack (Online)
1. Visit https://snack.expo.dev
2. Create new Snack
3. Copy your app code
4. Test live on your phone

### Option 2: Local Development
1. Use a code editor on your phone (e.g., Spck Editor, Acode)
2. Run `expo start` on your computer
3. Edit files on your phone
4. See changes instantly in Expo Go

### Option 3: GitHub Codespaces
1. Open project in GitHub Codespaces
2. Access from mobile browser
3. Full VS Code experience on mobile
4. Run and test directly

## Mobile-Specific Features

### Implemented
- Touch-optimized tap targets (minimum 44x44pt)
- Swipe gestures for navigation
- Pull-to-refresh (ready for implementation)
- Native status bar styling
- Platform-specific UI adaptations

### Ready to Add
- Photo capture with camera
- Share family profiles
- Export and share tree images
- Push notifications
- Offline data caching
- Biometric authentication

## Building for Production

### iOS (macOS required for final build)

1. Configure EAS Build:
```bash
npm install -g eas-cli
eas build:configure
```

2. Build for iOS:
```bash
eas build --platform ios
```

3. Submit to App Store:
```bash
eas submit --platform ios
```

### Android

1. Build APK/AAB:
```bash
eas build --platform android
```

2. Submit to Play Store:
```bash
eas submit --platform android
```

## Data Structure

The app uses the same family data structure as the web app:

```typescript
interface Individual {
  id: string;
  fullName: string;
  nickname?: string;
  gender: 'male' | 'female' | 'other';
  dateOfBirth?: string;
  dateOfDeath?: string;
  status: 'living' | 'deceased' | 'unknown';
  birthplace?: string;
  currentResidence?: string;
  occupation?: string;
  biography?: string;
  generation?: number;
  branch?: string;
  photoUrl?: string;
  confirmed: boolean;
}
```

## Customization

### Theme Colors

Edit `src/utils/colors.ts`:

```typescript
export const Colors = {
  light: {
    primary: '#1a2b3f',    // Navy blue
    secondary: '#d4af37',  // Gold
    // ...
  },
  dark: {
    // Dark theme colors
  },
};
```

### Family Data

Replace `src/data/family_tree_data.json` with your own data following the same structure.

## Troubleshooting

### App won't start
```bash
# Clear cache and restart
npm start -- --clear
```

### Metro bundler issues
```bash
# Kill any running Metro processes
npx react-native start --reset-cache
```

### iOS build errors
```bash
# Clean iOS build
cd ios && pod install && cd ..
```

### Android build errors
```bash
# Clean Android build
cd android && ./gradlew clean && cd ..
```

## Performance Tips

1. **Images**: Optimize photos before uploading (max 500KB)
2. **Data**: Paginate large family lists
3. **Caching**: Enable AsyncStorage for offline access
4. **Updates**: Use OTA updates for quick fixes

## Future Enhancements

- [ ] Photo upload and management
- [ ] Offline-first architecture with sync
- [ ] Family event calendar
- [ ] Stories and memories feature
- [ ] Video attachments
- [ ] Real-time collaboration
- [ ] Advanced tree visualization (interactive graph)
- [ ] DNA match integration
- [ ] Family messaging system
- [ ] Document attachments

## Testing

### On Real Devices
- iOS: Requires Apple Developer account ($99/year)
- Android: Free with Expo Go or development build

### Automated Testing
```bash
# Run tests
npm test

# Run with coverage
npm test -- --coverage
```

## Contributing

This is a private family application. Access is restricted to family members only.

## Support

For technical support or questions:
- Check the documentation
- Review the web app documentation
- Contact the family administrator

## License

Private - All Rights Reserved

---

Built with ❤️ for the entire extended family.
