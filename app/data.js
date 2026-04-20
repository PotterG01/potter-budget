import Papa from 'papaparse';

const TRANSACTIONS_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS0E0_p9CUfzguOv321053kDXvjqP6JCPaapAvbbU3D39OhKsPj6s40FMBoWAwSzY1k8Rsfx05d7RI2/pub?gid=1042712278&single=true&output=csv';
const BUDGET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS0E0_p9CUfzguOv321053kDXvjqP6JCPaapAvbbU3D39OhKsPj6s40FMBoWAwSzY1k8Rsfx05d7RI2/pub?gid=751953803&single=true&output=csv';

// Dashboard groups and their icons/config
const CATEGORY_CONFIG = {
  'Groceries': { icon: '🛒', group: 'living' },
  'Mortgage/Rent': { icon: '🏠', group: 'living', fixed: true },
  'Insurance': { icon: '🛡', group: 'living', fixed: true },
  'Utilities & Telecom': { icon: '💡', group: 'living' },
  'Automotive & Fuel': { icon: '⛽', group: 'living' },
  'Healthcare': { icon: '💊', group: 'living' },
  'Clothing & Shoes': { icon: '👗', group: 'living' },
  'Home (Furniture, Maintenance)': { icon: '🔨', group: 'living' },
  'Meals & Dining Out': { icon: '🍽', group: 'lifestyle' },
  'Alcohol': { icon: '🍷', group: 'lifestyle' },
  'Beauty & Wellbeing': { icon: '💅', group: 'lifestyle' },
  'Gyms & Fitness': { icon: '💪', group: 'lifestyle' },
  'Entertainment & Subscriptions': { icon: '🎬', group: 'lifestyle' },
  'Hobbies & Sports': { icon: '🏄', group: 'lifestyle' },
  'Shopping & Household': { icon: '🛍', group: 'lifestyle' },
  'Travel & Holidays': { icon: '✈️', group: 'lifestyle' },
  'Gifts': { icon: '🎁', group: 'lifestyle' },
  'Pets': { icon: '🐾', group: 'lifestyle' },
  'Buy Now Pay Later': { icon: '💳', group: 'lifestyle' },
  'Other / Uncategorised': { icon: '📦', group: 'lifestyle' },
  'Kids (School, Sports, Activities)': { icon: '👦', group: 'family' },
  'Lisa Allowance': { icon: '💜', group: 'family', fixed: true },
};

// Short display names for the dashboard
const SHORT_NAMES = {
  'Home (Furniture, Maintenance)': 'Home',
  'Entertainment & Subscriptions': 'Entertainment & Subs',
  'Kids (School, Sports, Activities)': 'Kids',
  'Other / Uncategorised': 'Other',
};

async function fetchCSV(url) {
  const response = await fetch(url, { cache: 'no-store' });
  const text = await response.text();
  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => resolve(results.data),
      error: (err) => reject(err),
    });
  });
}

function getCurrentMonthStr() {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[now.getMonth()]} ${now.getFullYear()}`;
}

function parseBudgetAmount(str) {
  if (!str || str === '-' || str === '') return 0;
  return parseFloat(str.replace(/[$,]/g, '')) || 0;
}

export async function fetchBudgetData() {
  try {
    const [transactions, budgetRows] = await Promise.all([
      fetchCSV(TRANSACTIONS_URL),
      fetchCSV(BUDGET_URL),
    ]);

    const currentMonth = getCurrentMonthStr();
    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    // Parse budget amounts from Budget tab
    // Budget tab has columns: Category, Monthly Budget, Actual (This Month), Variance, Variance %, Notes
    const budgetMap = {};
    for (const row of budgetRows) {
      const category = (row['Category'] || '').trim();
      const budget = parseBudgetAmount(row['Monthly Budget']);
      if (category && budget > 0) {
        budgetMap[category] = budget;
      }
    }

    // Add mortgage as a fixed monthly expense (paid from NAB offset, not in Westpac transactions)
    const FIXED_MONTHLY_COSTS = {
      'Mortgage/Rent': 4443,
    };

    // Calculate spending per Dashboard Group for current month
    const spendByGroup = {};
    let totalIncome = 0;

    // Pre-populate with fixed costs that don't appear in Westpac transactions
    for (const [group, amount] of Object.entries(FIXED_MONTHLY_COSTS)) {
      spendByGroup[group] = amount;
    }

    for (const txn of transactions) {
      const month = (txn['Month'] || '').trim();
      const dashGroup = (txn['Dashboard Group'] || '').trim();
      const budgetGroup = (txn['Budget Group'] || '').trim();
      const amount = parseFloat(txn['Amount']) || 0;

      if (month !== currentMonth) continue;

      if (budgetGroup === 'income') {
        totalIncome += amount;
        continue;
      }

      if (budgetGroup === 'transfer') continue;

      if (dashGroup && amount < 0) {
        spendByGroup[dashGroup] = (spendByGroup[dashGroup] || 0) + Math.abs(amount);
      }
    }

    // Build category array
    const categories = [];
    const seenGroups = new Set();

    for (const [groupName, config] of Object.entries(CATEGORY_CONFIG)) {
      const spent = spendByGroup[groupName] || 0;
      const budget = budgetMap[groupName] || 0;

      // Skip categories with no budget and no spend
      if (budget === 0 && spent === 0) continue;

      seenGroups.add(groupName);
      categories.push({
        name: SHORT_NAMES[groupName] || groupName,
        fullName: groupName,
        budget,
        spent: Math.round(spent * 100) / 100,
        group: config.group,
        icon: config.icon,
        fixed: config.fixed || false,
      });
    }

    // Add any dashboard groups that appear in transactions but aren't in our config
    for (const [groupName, spent] of Object.entries(spendByGroup)) {
      if (!seenGroups.has(groupName)) {
        categories.push({
          name: groupName,
          fullName: groupName,
          budget: budgetMap[groupName] || 0,
          spent: Math.round(spent * 100) / 100,
          group: 'lifestyle',
          icon: '📌',
          fixed: false,
        });
      }
    }

    // Get last updated timestamp from most recent transaction
    let lastTransaction = '';
    for (const txn of transactions) {
      if ((txn['Month'] || '').trim() === currentMonth) {
        const date = (txn['Date'] || '').trim();
        if (date > lastTransaction) lastTransaction = date;
      }
    }

    return {
      categories,
      income: totalIncome,
      currentMonth,
      dayOfMonth,
      daysInMonth,
      lastTransaction,
      lastFetched: new Date().toLocaleString('en-AU', { 
        day: 'numeric', month: 'short', year: 'numeric', 
        hour: '2-digit', minute: '2-digit' 
      }),
    };
  } catch (error) {
    console.error('Failed to fetch budget data:', error);
    throw error;
  }
}
