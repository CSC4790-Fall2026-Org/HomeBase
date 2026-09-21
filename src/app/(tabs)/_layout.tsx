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
        name="explore"
        options={{ title: "Explore" }}
      />

      <Tabs.Screen
        name="house"
        options={{ title: "House" }}
      />
    </Tabs>
  );
}