# HomeBase

HomeBase is a mobile household management application built with React Native and Expo. The application allows members of a household to manage shared household information and tasks in one place.

## Technology Stack

- Mobile App: React Native + Expo
- Programming Language: JavaScript / JSX
- IDE: IntelliJ IDEA / Visual Studio Code
- Backend: Firebase
- Database: Cloud Firestore
- Authentication: Firebase Authentication
- Version Control: Git + GitHub
- UI Design/Prototyping: Figma

## Branch for Evaluation

The branch that should be used for evaluation is:

`main`

Please use the `main` branch when examining and running the project.

## Prerequisites

The following are required to run HomeBase:

- Node.js
- npm
- Expo
- Expo Go on an iOS or Android device

## Getting the Project

Clone the repository:

```bash
git clone https://github.com/CSC4790-Fall2026-Org/HomeBase.git
```

Navigate into the project directory:

```bash
cd HomeBase
```

Make sure you are using the `main` branch:

```bash
git checkout main
```

## Installing Dependencies

Install all project dependencies with:

```bash
npm install
```

All required project dependencies are listed in `package.json`.

## Running the Application

Start the Expo development server:

```bash
npx expo start --go
```

If the application does not load correctly because of an old Expo cache, use:

```bash
npx expo start --go -c
```

## Running on Expo Go

1. Install Expo Go on an iOS or Android device.
2. Run the Expo command from the project directory.
3. Make sure the computer and mobile device are connected to the same network.
4. Scan the QR code displayed by Expo.
5. Open the HomeBase project in Expo Go.

## Firebase

HomeBase uses Firebase for backend services.

### Firebase Authentication

Firebase Authentication is used for:

- Creating user accounts
- Signing users in
- Managing authenticated users

### Cloud Firestore

Cloud Firestore is used to store and synchronize household data, including:

- User information
- Houses
- Household members
- Grocery items
- Notes
- Calendar events
- Chores
- Chore completion history
- Household messages

The Firebase configuration is located in:

`src/services/firebase.js`

## Application Features

### Authentication

- User registration
- User sign-in
- Firebase Authentication

### Households

- Create a household
- Join a household using an invite code
- View household members

### Groceries

- Add grocery items
- Organize grocery items
- Mark items as completed
- Delete items
- Shared household grocery list

### Notes

- Create notes
- Edit notes
- Delete notes
- Shared household notes

### Calendar

- Household calendar functionality
- Shared household events

### Chores

- Create chores from a list of common chores
- Create custom chores
- Assign chores to household members
- Set chore frequency
- Mark chores as completed
- View upcoming recurring chores
- View chore completion history
- Record who completed a chore and when

## Basic Testing

After launching the application, the following functionality can be tested:

1. Create a new account or sign in with an existing account.
2. Create or join a household.
3. Verify that household information and members are displayed.
4. Test the shared grocery list.
5. Create, edit, and delete a note.
6. Test the calendar.
7. Open the Chores feature.
8. Add a chore and assign it to a household member.
9. Mark the chore as completed.
10. Verify that the completed recurring chore moves to the Upcoming section.
11. Verify that the chore completion appears in the History section.

## Project Structure

The main application code is located in:

```text
src/
├── app/
│   ├── _layout.tsx
│   ├── index.tsx
│   ├── house.tsx
│   ├── chores.tsx
│   ├── (auth)/
│   └── (tabs)/
├── context/
│   └── AuthContext.jsx
└── services/
    └── firebase.js
```

## Troubleshooting

If Expo is displaying an outdated version of the application, stop the Expo server and run:

```bash
npx expo start --go -c
```

If dependencies are missing, run:

```bash
npm install
```

Then restart Expo:

```bash
npx expo start --go
```

## Evaluation

For evaluation, use the `main` branch of the GitHub repository.

The expected startup process is:

```bash
git clone https://github.com/CSC4790-Fall2026-Org/HomeBase.git
cd HomeBase
git checkout main
npm install
npx expo start --go
```
