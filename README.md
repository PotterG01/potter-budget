# Potter Budget Dashboard

ADHD-friendly budget tracker for the Gillett-Potter household. Reads live data from Google Sheets.

## Quick Deploy to Vercel

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) and sign in with GitHub
3. Click "Add New Project" → Import this repository
4. Click "Deploy" (no settings to change)
5. Your dashboard will be live at `your-project.vercel.app`

## Add to Phone Home Screen

Once deployed:
- **iPhone**: Open the URL in Safari → Share → "Add to Home Screen"
- **Android**: Open in Chrome → Menu → "Add to Home Screen"

This gives you an app-like icon that opens the dashboard without browser chrome.

## How It Works

- Reads transaction and budget data from published Google Sheets CSVs
- Automatically detects the current month
- Calculates spending pace (daily rate vs budget rate)
- Shows traffic-light status for each category
- Tap any category for detailed pace breakdown

## Data Source

The app reads from two published CSV URLs from your Google Sheet:
- Transactions tab: contains all transaction history
- Budget tab: contains monthly budget amounts per category

If you need to update the URLs, edit `app/data.js`.

## Refreshing Data

- Data is fetched fresh each time you open the app
- Tap the "GP" button in the top-right to manually refresh
- Google Sheets published CSVs update within ~5 minutes of sheet changes

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
