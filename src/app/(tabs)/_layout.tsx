import { Tabs } from "expo-router";
import { Text } from "react-native";

const COLORS = {
  background: "#FFFBF7",
  active: "#8B78C6",
  inactive: "#A8A1B5",
  border: "#EEE9F5",
};

function TabEmoji({ emoji, focused }) {
  return (
    <Text
      style={{
        fontSize: 24,
        opacity: focused ? 1 : 0.65,
      }}
    >
      {emoji}
    </Text>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: COLORS.active,
        tabBarInactiveTintColor: COLORS.inactive,
        tabBarStyle: {
            backgroundColor: "#FFFBF7",
            borderTopColor: "#EEE9F5",
            borderTopWidth: 1,
            height: 80,
            paddingTop: 8,
            paddingBottom: 18,
            elevation: 0,
          },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="🏡" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="📅" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="groceries"
        options={{
          title: "Groceries",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="🛒" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="notes"
        options={{
          title: "Notes",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="📝" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="groupchat"
        options={{
          title: "Group Chat",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="💬" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="chores"
        options={{
          title: "Chores",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="🧹" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="expenses"
        options={{
          title: "Expenses",
          tabBarIcon: ({ focused }) => (
            <TabEmoji emoji="💸" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}