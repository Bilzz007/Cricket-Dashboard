# Mobile App Features & Development Guide

## 🎯 Why a Mobile App?

The mobile app provides a native, optimized experience for family members to access the family tree anywhere, anytime. Key advantages:

- **On-the-Go Access**: View family information while traveling or at family gatherings
- **Touch-Optimized**: Designed specifically for touch interactions
- **Offline Support**: Access cached data without internet connection
- **Camera Integration**: Take photos directly in the app
- **Push Notifications**: Get notified about family events and updates
- **Native Performance**: Smooth, responsive interface

## 📱 Developing from Your Mobile Device

One of the unique aspects of this app is that you can develop it **directly on your mobile phone**!

### Option 1: Expo Go (Recommended for Beginners)

**Setup Time**: 5 minutes

1. **Install Expo Go** on your phone:
   - iOS: App Store → Search "Expo Go"
   - Android: Play Store → Search "Expo Go"

2. **On your computer**, navigate to the project and start:
   ```bash
   cd family-tree-mobile
   npm start
   ```

3. **Scan the QR code**:
   - iOS: Use Camera app
   - Android: Use Expo Go app

4. **Edit and see changes instantly**:
   - Edit files on your computer
   - Save the file
   - App reloads automatically on your phone

### Option 2: Edit on Mobile with Spck Editor

**Setup Time**: 10 minutes

1. **Install Spck Editor** (free code editor for mobile):
   - iOS: Search "Spck Editor" in App Store
   - Android: Search "Spck Editor" in Play Store

2. **Clone the repository** in Spck Editor:
   - Open Spck Editor
   - Tap "+" → "Clone from URL"
   - Enter your repository URL
   - Login with GitHub

3. **Run development server** on computer:
   ```bash
   cd family-tree-mobile
   npm start
   ```

4. **Edit code on your phone**:
   - Open files in Spck Editor
   - Make changes
   - Save
   - See updates instantly in Expo Go

### Option 3: GitHub Codespaces (Full Cloud Development)

**Setup Time**: 15 minutes

1. **Open project in Codespaces**:
   - Go to your GitHub repository
   - Click "Code" → "Codespaces" → "New codespace"

2. **Access from mobile browser**:
   - Open the codespace URL on your phone
   - You get full VS Code in the browser

3. **Start the app**:
   ```bash
   npm start
   ```

4. **Test on your phone**:
   - Use Expo Go to scan the QR code
   - Or use the web preview

### Option 4: Expo Snack (Online Playground)

**Setup Time**: 2 minutes (fastest!)

1. **Go to** https://snack.expo.dev

2. **Copy your app code** into the editor

3. **Scan QR code** with Expo Go

4. **Edit and test** instantly online

Perfect for:
- Quick prototypes
- Testing specific features
- Sharing examples with family members who want to contribute

## 🚀 Mobile-Specific Features You Can Add

### 1. Camera Integration (Ready to Implement)

```typescript
import * as ImagePicker from 'expo-image-picker';

const takePhoto = async () => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') return;
  
  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  
  if (!result.canceled) {
    // Upload to Supabase
    uploadPhoto(result.assets[0].uri);
  }
};
```

### 2. Share Family Profiles

```typescript
import * as Sharing from 'expo-sharing';

const shareProfile = async (person: Individual) => {
  const message = `Check out ${person.fullName}'s family profile!`;
  await Sharing.shareAsync(message);
};
```

### 3. Push Notifications

```typescript
import * as Notifications from 'expo-notifications';

// Setup notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Send notification
await Notifications.scheduleNotificationAsync({
  content: {
    title: "Family Birthday",
    body: "It's John's birthday today!",
  },
  trigger: null,
});
```

### 4. Offline Data Caching

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

// Cache family data
const cacheFamilyData = async (data: any) => {
  await AsyncStorage.setItem('family_data', JSON.stringify(data));
};

// Retrieve cached data
const getCachedData = async () => {
  const data = await AsyncStorage.getItem('family_data');
  return data ? JSON.parse(data) : null;
};
```

### 5. Biometric Authentication

```typescript
import * as LocalAuthentication from 'expo-local-authentication';

const authenticateUser = async () => {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  
  if (hasHardware && isEnrolled) {
    const result = await LocalAuthentication.authenticateAsync();
    return result.success;
  }
  return false;
};
```

## 🎨 UI/UX Best Practices for Mobile

### Touch Targets
- Minimum size: **44x44 points** (Apple) / **48x48 dp** (Android)
- Current implementation: All buttons are 50pt+ height
- Spacing: 8-12pt between interactive elements

### Gestures
```typescript
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';

// Swipe actions on person cards
<Swipeable
  renderRightActions={() => (
    <View style={styles.swipeAction}>
      <Text>Edit</Text>
    </View>
  )}
>
  <PersonCard person={person} />
</Swipeable>
```

### Loading States
```typescript
const [loading, setLoading] = useState(true);

{loading ? (
  <ActivityIndicator size="large" color="#1a2b3f" />
) : (
  <FlatList data={individuals} />
)}
```

### Pull to Refresh
```typescript
<FlatList
  data={individuals}
  refreshControl={
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor="#1a2b3f"
    />
  }
/>
```

## 🔧 Development Workflow

### Daily Development Cycle

1. **Morning**: Check family ideas/requests
2. **Code**: Make changes in your preferred editor
3. **Test**: Instantly see changes in Expo Go
4. **Iterate**: Refine based on testing
5. **Commit**: Push changes to repository
6. **Share**: Family members can test immediately

### Quick Testing Checklist

- [ ] Test on both iPhone and Android
- [ ] Check dark mode
- [ ] Test with long names
- [ ] Verify touch targets
- [ ] Test offline mode
- [ ] Check loading states
- [ ] Test with large families (100+ members)

### Performance Monitoring

```typescript
import { InteractionManager } from 'react-native';

// Wait for animations to complete
InteractionManager.runAfterInteractions(() => {
  // Load heavy data
  loadFamilyData();
});
```

## 📊 Ideas for New Features

### Family Events Calendar
```typescript
// Add to HomeScreen.tsx
const upcomingBirthdays = individuals
  .filter(ind => {
    if (!ind.dateOfBirth) return false;
    const dob = new Date(ind.dateOfBirth);
    const today = new Date();
    const upcoming = new Date(today.setMonth(today.getMonth() + 1));
    return dob >= today && dob <= upcoming;
  })
  .sort((a, b) => 
    new Date(a.dateOfBirth!).getTime() - new Date(b.dateOfBirth!).getTime()
  );
```

### Family Chat
```typescript
// New screen: ChatScreen.tsx
import { GiftedChat } from 'react-native-gifted-chat';

const ChatScreen = () => {
  const [messages, setMessages] = useState([]);
  
  const onSend = useCallback((messages = []) => {
    // Send to Supabase
    sendMessage(messages[0]);
  }, []);
  
  return <GiftedChat messages={messages} onSend={onSend} />;
};
```

### Family Stories (Voice & Text)
```typescript
import { Audio } from 'expo-av';

const recordStory = async () => {
  const { status } = await Audio.requestPermissionsAsync();
  if (status !== 'granted') return;
  
  const recording = new Audio.Recording();
  await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
  await recording.startAsync();
  
  // Stop and save
  await recording.stopAndUnloadAsync();
  const uri = recording.getURI();
  uploadStory(uri);
};
```

### Family Map
```typescript
import MapView, { Marker } from 'react-native-maps';

const FamilyMapScreen = () => {
  return (
    <MapView style={styles.map}>
      {individuals.map(person => 
        person.currentResidence && (
          <Marker
            key={person.id}
            coordinate={getCoordinates(person.currentResidence)}
            title={person.fullName}
          />
        )
      )}
    </MapView>
  );
};
```

### Timeline View
```typescript
// Visual timeline of family events
const Timeline = () => {
  const events = [
    ...individuals.map(p => ({ 
      type: 'birth', 
      date: p.dateOfBirth, 
      person: p 
    })),
    ...relationships
      .filter(r => r.type === 'marriage')
      .map(r => ({ 
        type: 'marriage', 
        date: r.startDate, 
        relationship: r 
      })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date));
  
  return <FlatList data={events} renderItem={renderEvent} />;
};
```

## 🎓 Learning Resources

### React Native Basics
- Expo Documentation: https://docs.expo.dev
- React Native Tutorial: https://reactnative.dev/docs/tutorial
- TypeScript Guide: https://www.typescriptlang.org/docs

### Mobile Development from Mobile
- Spck Editor Tutorial: https://spck.io/docs
- GitHub Mobile: https://github.com/mobile
- Expo Go Guide: https://docs.expo.dev/get-started/expo-go

### Community
- Expo Forums: https://forums.expo.dev
- React Native Discord: https://discord.com/invite/reactiflux
- Stack Overflow: `[react-native]` tag

## 🚀 Deployment

### TestFlight (iOS Beta)
```bash
eas build --platform ios
eas submit --platform ios
```
Share TestFlight link with family for beta testing!

### Google Play Internal Testing (Android)
```bash
eas build --platform android --profile production
eas submit --platform android
```
Invite family members to internal testing track!

## 💡 Tips for Success

1. **Start Small**: Add one feature at a time
2. **Test Often**: Check on real devices regularly
3. **Get Feedback**: Ask family members to test
4. **Iterate**: Improve based on actual usage
5. **Document**: Write notes about your changes
6. **Have Fun**: This is for your family!

## 🎉 Your Next Steps

1. **Run the app** on your phone with Expo Go
2. **Pick one new feature** from the ideas above
3. **Implement it** (copy the code and adapt)
4. **Test it** with your family
5. **Share your success**!

Remember: You don't need to be an expert. Start simple, learn as you go, and build something amazing for your family! 🌳
