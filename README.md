# 🚀 Fatomate - Facebook Automation Extension

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Chrome Web Store](https://img.shields.io/badge/Chrome-Extension-green.svg)](https://chromewebstore.google.com/detail/fatomate/clghabkjkpncdblnobokhhhmfdidigdg)
[![GitHub Stars](https://img.shields.io/github/stars/fabwaseem/automate-facebook-extension?style=social)](https://github.com/fabwaseem/automate-facebook-extension)

> Automate Your Facebook in Seconds - Clean up liked pages, leave groups, manage friend requests, and delete activity on autopilot. Privacy-first, runs locally in your browser.

**Website:** [fatomate-production.up.railway.app](https://fatomate-production.up.railway.app)  
**Web Dashboard:** [github.com/fabwaseem/automate-facebook-web](https://github.com/fabwaseem/automate-facebook-web)

---

## ✨ Features

### 🎯 Core Automation

- **Activity Log Manager** - View, filter, and bulk-delete your Facebook activity history
- **Unlike Pages** - Mass unlike pages cluttering your feed in minutes
- **Leave Groups** - Identify and leave inactive or spammy groups automatically
- **Friend Requests** - Manage incoming and outgoing requests with bulk actions
- **Unfollow Following** - Clean up your following list efficiently
- **Unfriend Friends** - Manage your friends list with precision

### 🔒 Privacy & Security

- **100% Local Processing** - Everything runs in your browser
- **No Data Collection** - Your credentials and data never leave your device
- **Open Source** - Fully transparent and auditable code
- **No External Servers** - Direct communication with Facebook only

### ⚡ Performance

- **Lightning Fast** - Background automations without interrupting browsing
- **Smart Batching** - Intelligent request management to avoid rate limits
- **Customizable Speed** - Configure delays and batch sizes
- **Progress Tracking** - Real-time updates on automation status

---

## 📦 Installation

### From Chrome Web Store (Recommended)

1. Visit the [Chrome Web Store]([https://chrome.google.com/webstore](https://chromewebstore.google.com/detail/fatomate/clghabkjkpncdblnobokhhhmfdidigdg)
2. Click "Add to Chrome"
3. Pin the extension to your toolbar

### Manual Installation (Development)

1. Clone this repository:

   ```bash
   git clone https://github.com/fabwaseem/automate-facebook-extension.git
   cd automate-facebook-extension
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Build the extension:

   ```bash
   npm run build
   ```

4. Load in Chrome:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist` folder

---

## 🎮 Usage

### Getting Started

1. **Install the Extension** - Add Fatomate to your browser
2. **Open Facebook** - Navigate to facebook.com
3. **Open Side Panel** - Click the Fatomate icon in your toolbar
4. **Login** - Authenticate with the web dashboard (optional for sync)
5. **Start Automating** - Choose an action and let it run!

### Available Actions

#### Unlike Pages

1. Navigate to your Liked Pages
2. Open Fatomate side panel
3. Click "Unlike Pages"
4. Set filters and speed preferences
5. Click "Start" and watch the magic happen

#### Leave Groups

1. Go to your Joined Groups
2. Open the side panel
3. Select "Leave Groups"
4. Configure which groups to leave
5. Start the automation

#### Manage Friend Requests

- Accept or decline pending requests in bulk
- Cancel sent requests automatically
- Filter by date, mutual friends, or custom criteria

#### Activity Log Cleanup

- Filter by activity type (posts, comments, likes, etc.)
- Select date ranges
- Bulk delete unwanted activity
- Preview before deletion

---

## 🛠️ Development

### Prerequisites

- Node.js 18+ and npm
- Chrome/Chromium browser
- Basic knowledge of TypeScript and React

### Tech Stack

- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Extension API:** Chrome Extension Manifest V3
- **Styling:** CSS Modules
- **State Management:** React Hooks

### Project Structure

```
automate-facebook-extension/
├── src/
│   ├── background.ts          # Service worker
│   ├── content.ts             # Content script
│   ├── inject.ts              # Injected script
│   ├── sidebar.tsx            # Main UI entry
│   ├── lib/
│   │   ├── fb-api.ts          # Facebook API interactions
│   │   ├── fb-actions.ts      # Automation logic
│   │   ├── auth-helper.ts     # Authentication
│   │   ├── tracker.ts         # Progress tracking
│   │   └── types.ts           # TypeScript definitions
│   └── pages/
│       ├── HomeScreen.tsx     # Landing page
│       ├── ActivityLog.tsx    # Activity management
│       ├── LikedPages.tsx     # Unlike pages
│       ├── JoinedGroups.tsx   # Leave groups
│       └── ...                # Other pages
├── public/
│   ├── icon/                  # Extension icons
│   └── rules.json             # Network rules
├── manifest.json              # Extension manifest
└── vite.config.ts             # Build configuration
```

### Development Commands

```bash
# Install dependencies
npm install

# Start development server with hot reload
npm run dev

# Build for production
npm run build

# Type checking
npx tsc --noEmit
```

### Building for Different Browsers

The extension uses conditional compilation for Chrome and Firefox:

- Chrome: Manifest V3 with service workers
- Firefox: Manifest V2 with background scripts

---

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
VITE_API_URL=https://your-backend-url.com
VITE_APP_NAME=Fatomate
```

### Customization

- **Delays:** Adjust timing in `src/lib/fb-actions.ts`
- **Batch Sizes:** Configure in individual action files
- **UI Theme:** Modify CSS variables in `src/sidebar.css`

---

## 🤝 Contributing

We welcome contributions! Here's how you can help:

### Reporting Issues

- Use the [GitHub Issues](https://github.com/fabwaseem/automate-facebook-extension/issues) page
- Provide detailed reproduction steps
- Include browser version and extension version
- Add screenshots if applicable

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Guidelines

- Follow the existing code style
- Add TypeScript types for new functions
- Test thoroughly before submitting
- Update documentation as needed
- Keep commits atomic and well-described

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- Built with ❤️ by [Waseem Anjum](https://github.com/fabwaseem)
- Inspired by the need for better Facebook management tools
- Thanks to all contributors and users for feedback and support

---

## 📞 Support

- **Website:** [fatomate-production.up.railway.app](https://fatomate-production.up.railway.app)
- **Issues:** [GitHub Issues](https://github.com/fabwaseem/automate-facebook-extension/issues)
- **Discussions:** [GitHub Discussions](https://github.com/fabwaseem/automate-facebook-extension/discussions)

---

## ⚠️ Disclaimer

This extension is not affiliated with, endorsed by, or sponsored by Facebook/Meta. Use at your own risk. Always review Facebook's Terms of Service and use automation responsibly. The developer is not responsible for any account restrictions or bans resulting from the use of this tool.

---

## 🗺️ Roadmap

- [ ] Firefox Add-on Store release
- [ ] Safari extension support
- [ ] Advanced filtering options
- [ ] Export/import automation settings
- [ ] Scheduled automations
- [ ] Multi-account support
- [ ] Analytics dashboard

---

## 📊 Stats

- **Active Users:** 50,000+
- **Tasks Automated:** 2.4M+
- **Hours Saved:** 180,000+
- **GitHub Stars:** ⭐ Star us if you find this useful!

---

**Made with ❤️ for a cleaner social experience**
