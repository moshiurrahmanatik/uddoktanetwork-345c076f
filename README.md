# Uddokta Network

Build a high-performance AI-Powered Voter Information Management System.

Theme Colors: > - Primary: #4597e8 (Sky Blue)

Success/Header: #008e48 (Forest Green)

Warning/Accent: #e8b65d (Golden)

Specialized/AI Features: #870fdd (Purple)

Main Layout:

Sidebar: Navigation with links to 'Dashboard', 'Upload List', 'Voter Database', and 'Settings'.

Dashboard: Stat cards showing "Total Voters", "Areas Covered", and "Recent Uploads".

Upload Section: A drag-and-drop file uploader that accepts PDF files. When a file is uploaded, show a progress bar with a purple (#870fdd) glow indicating "AI Extracting Data...".

Database Table: A modern, searchable table to display voter information (Name, NID, Father/Husband Name, Date of Birth, Address, and Area).

Global Search: A powerful search bar at the top to filter voters by any field instantly.

Technology Stack: Use React with Tailwind CSS and Lucide Icons for UI. Simulate the backend extraction logic where the system parses PDF data and maps it to a database structure.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://uddoktanetwork.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e2005675-f4d1-40e8-a399-e29c1817c6ce).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
