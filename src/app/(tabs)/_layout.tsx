import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen
        name="home"
        options={{ title: "Home" }}
      />

      <Tabs.Screen
        name="calendar"
        options={{ title: "Calendar" }}
      />

      <Tabs.Screen
        name="groceries"
        options={{ title: "Groceries" }}
      />

      <Tabs.Screen
        name="notes"
        options={{ title: "Notes" }}
      />

      <Tabs.Screen
        name="groupchat"
        options={{ title: "Group Chat" }}
      />

        <Tabs.Screen
        name="chores"
        options={{ title: "Chores" }}
      />
        <Tabs.Screen
        name="expenses"
        options={{ title: "Expense Tracking" }}
       />
    </Tabs>
  );
}