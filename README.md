
# FocusOS

FocusOS is a gamified personal productivity workspace
designed for students and software developers.

It combines productivity tools, progress tracking and
an interactive virtual desk companion in a single
responsive web application.

## Features

- Live clock and personalised greetings
- Pomodoro focus timer
- Short and long break modes
- Animated virtual desk companion named Pixel
- Daily mission management with CRUD operations
- Mission filtering and completion tracking
- XP rewards and level progression
- Learning streak calculation
- GitHub-style activity heatmap
- GitHub public profile integration
- Persistent browser storage
- Dark and light themes
- Responsive mobile-friendly interface

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript
- Browser LocalStorage
- GitHub REST API
- Git and GitHub

## Getting Started

1. Clone this repository.
2. Open the project folder in VS Code.
3. Open index.html using Live Server.
4. Start using FocusOS.

No package installation or API key is required.

For production, serve only `index.html`, `style.css`, and `script.js`
from an HTTPS origin. Git archives exclude the tracked terminal
transcripts. For other deployment methods, publish only the three
application files.

## Project Structure

    focusos/
    ├── index.html
    ├── style.css
    ├── script.js
    ├── README.md
    ├── AGENTS.md
    └── .gitignore

## Concepts Practised

- DOM manipulation
- JavaScript event handling
- Arrays and objects
- CRUD operations
- Application state management
- Asynchronous JavaScript
- REST API integration
- Error handling
- Browser storage
- Responsive web design
- Git branching and pull requests
- AI-assisted software development

## Data and Privacy

Application progress is stored locally in the browser.
GitHub integration retrieves publicly available profile
information.

The application does not require account authentication
or store data on a backend server.

## Current Limitations

- Data is not synchronised across devices.
- Refreshing the page resets an active timer.
- Missions remain available until manually deleted.
- The desk companion uses predefined responses.

## Future Improvements

- TypeScript migration
- React-based frontend
- Backend API using Node.js
- PostgreSQL database
- User authentication
- AI-powered productivity assistant
- Physical ESP32 desk companion integration

## Author

Bibisha Bhattarai

## Project Status

Version 1.0
