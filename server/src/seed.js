import 'dotenv/config';
import { connectDB } from './config/db.js';
import { Module } from './models/Module.js';
import { Problem } from './models/Problem.js';

const SEED_MODULES = [
  {
    title: 'Arrays, Hashing & Two Pointers',
    slug: 'arrays-hashing-two-pointers',
    category: 'Data Structures',
    difficulty: 'Beginner',
    estimatedMinutes: 45,
    order: 1,
    summary: 'Master constant-time lookups with hash maps and O(n) linear scans using the two-pointer technique.',
    lessons: [
      {
        title: 'Hash Map Lookup Patterns',
        order: 1,
        contentMarkdown:
          'Hash maps trade O(n) space for O(1) average lookup time. Use them whenever you need complement searches (e.g., Two Sum) or frequency counting.',
        codeSnippet: 'seen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        return [seen[target - x], i]\n    seen[x] = i',
      },
      {
        title: 'Converging Two Pointers',
        order: 2,
        contentMarkdown:
          'On sorted arrays, place `left = 0` and `right = n - 1` and move inward based on the current sum or condition.',
        codeSnippet: 'l, r = 0, len(arr) - 1\nwhile l < r:\n    curr = arr[l] + arr[r]\n    if curr == target: return [l, r]\n    elif curr < target: l += 1\n    else: r -= 1',
      },
    ],
  },
  {
    title: 'Stacks, Queues & Monotonic Structures',
    slug: 'stacks-queues-monotonic',
    category: 'Data Structures',
    difficulty: 'Intermediate',
    estimatedMinutes: 50,
    order: 2,
    summary: 'Solve bracket matching, expression evaluation, and next-greater-element problems using LIFO/FIFO structures.',
    lessons: [
      {
        title: 'LIFO Matching & Undo Semantics',
        order: 1,
        contentMarkdown:
          'A stack tracks the most recently opened unresolved token—ideal for validating nested brackets or HTML tags.',
        codeSnippet: 'stack = []\nfor ch in s:\n    if ch in "([{": stack.append(ch)',
      },
    ],
  },
  {
    title: 'Dynamic Programming Foundations',
    slug: 'dynamic-programming-foundations',
    category: 'Algorithms',
    difficulty: 'Advanced',
    estimatedMinutes: 75,
    order: 3,
    summary: 'Break overlapping subproblems into state transitions using memoization and bottom-up tabulation.',
    lessons: [
      {
        title: 'State, Transition & Base Cases',
        order: 1,
        contentMarkdown:
          'Define `dp[i]` clearly in plain English before writing loops. Verify base cases (`dp[0]`) and iteration order.',
        codeSnippet: 'dp = [float("inf")] * (amount + 1)\ndp[0] = 0',
      },
    ],
  },
];

const SEED_PROBLEMS = [
  {
    title: 'Two Sum',
    slug: 'two-sum',
    difficulty: 'Easy',
    category: 'Arrays & Hashing',
    tags: ['Array', 'Hash Table'],
    descriptionMarkdown:
      'Given an array of integers `nums` (read as space-separated integers on line 1) and an integer `target` (line 2), print the 0-based indices of the two numbers that add up to `target` separated by a space.',
    constraints: ['2 <= nums.length <= 10^4', '-10^9 <= nums[i] <= 10^9', 'Exactly one valid answer exists.'],
    examples: [
      { input: '2 7 11 15\n9', output: '0 1', explanation: 'nums[0] + nums[1] == 9' },
    ],
    starterCode: {
      python:
        'import sys\nlines = sys.stdin.read().strip().splitlines()\nnums = list(map(int, lines[0].split()))\ntarget = int(lines[1])\nseen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        print(seen[target - x], i)\n        break\n    seen[x] = i\n',
      javascript:
        'const fs = require("fs");\nconst lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/);\nconst nums = lines[0].split(" ").map(Number);\nconst target = Number(lines[1]);\n// Print two indices\n',
      java: 'import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
      cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}\n',
    },
    testCases: [
      { input: '2 7 11 15\n9', expectedOutput: '0 1', isHidden: false },
      { input: '3 2 4\n6', expectedOutput: '1 2', isHidden: false },
      { input: '3 3\n6', expectedOutput: '0 1', isHidden: true },
    ],
  },
  {
    title: 'Valid Parentheses',
    slug: 'valid-parentheses',
    difficulty: 'Easy',
    category: 'Stacks',
    tags: ['String', 'Stack'],
    descriptionMarkdown:
      'Given a string containing just the characters `(`, `)`, `{`, `}`, `[` and `]`, print `true` if the input string is valid and `false` otherwise.',
    constraints: ['1 <= s.length <= 10^4'],
    examples: [
      { input: '()[]{}', output: 'true', explanation: 'All brackets close in proper order.' },
    ],
    starterCode: {
      python:
        'import sys\ns = sys.stdin.read().strip()\n# Print true or false\n',
      javascript:
        'const fs = require("fs");\nconst s = fs.readFileSync(0, "utf8").trim();\n',
    },
    testCases: [
      { input: '()[]{}', expectedOutput: 'true', isHidden: false },
      { input: '(]', expectedOutput: 'false', isHidden: false },
      { input: '({[]})', expectedOutput: 'true', isHidden: true },
    ],
  },
  {
    title: 'Coin Change Minimum Coins',
    slug: 'coin-change-min-coins',
    difficulty: 'Medium',
    category: 'Dynamic Programming',
    tags: ['DP', 'BFS'],
    descriptionMarkdown:
      'Given coin denominations on line 1 (space-separated) and a target `amount` on line 2, print the fewest number of coins needed to make up that amount, or `-1` if impossible.',
    constraints: ['1 <= coins.length <= 12', '0 <= amount <= 10^4'],
    examples: [
      { input: '1 2 5\n11', output: '3', explanation: '11 = 5 + 5 + 1' },
    ],
    starterCode: {
      python: 'import sys\nlines = sys.stdin.read().strip().splitlines()\ncoins = list(map(int, lines[0].split()))\namount = int(lines[1])\n',
      javascript: 'const fs = require("fs");\nconst lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/);\n',
    },
    testCases: [
      { input: '1 2 5\n11', expectedOutput: '3', isHidden: false },
      { input: '2\n3', expectedOutput: '-1', isHidden: false },
      { input: '1 3 4\n6', expectedOutput: '2', isHidden: true },
    ],
  },
];

async function seed() {
  await connectDB();
  for (const mod of SEED_MODULES) {
    await Module.findOneAndUpdate({ slug: mod.slug }, mod, { upsert: true, new: true });
  }
  for (const prob of SEED_PROBLEMS) {
    await Problem.findOneAndUpdate({ slug: prob.slug }, prob, { upsert: true, new: true });
  }
  console.log(`Seeded ${SEED_MODULES.length} modules and ${SEED_PROBLEMS.length} problems.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
