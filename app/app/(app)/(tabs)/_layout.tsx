import React from "react";
import { StyleSheet, View } from "react-native";
import { BottomTabBar, Tabs } from "expo-router/tabs";
import Ionicons from "@expo/vector-icons/Ionicons";

import { ListenMiniPlayer } from "@/components/ListenMiniPlayer";
import { copy } from "@/copy";
import { colors, fonts } from "@/theme";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => (
        <View>
          <ListenMiniPlayer />
          <BottomTabBar {...props} />
        </View>
      )}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.moss,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 6
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyMedium,
          fontSize: 11
        },
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.paper }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: copy.tabs.home,
          tabBarLabel: copy.tabs.home,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? "home" : "home-outline"} size={size} color={typeof color === "string" ? color : undefined} />
          )
        }}
      />
      <Tabs.Screen
        name="decks"
        options={{
          title: copy.tabs.decks,
          tabBarLabel: copy.tabs.decks,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? "albums" : "albums-outline"} size={size} color={typeof color === "string" ? color : undefined} />
          )
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: copy.tabs.focus,
          tabBarLabel: copy.tabs.focus,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? "timer" : "timer-outline"} size={size} color={typeof color === "string" ? color : undefined} />
          )
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: copy.tabs.you,
          tabBarLabel: copy.tabs.you,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              name={focused ? "person-circle" : "person-circle-outline"}
              size={size}
              color={typeof color === "string" ? color : undefined}
            />
          )
        }}
      />
    </Tabs>
  );
}
