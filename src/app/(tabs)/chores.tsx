import { Stack } from "expo-router";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    onSnapshot,
    serverTimestamp,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type Member = {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
};

type Chore = {
  id: string;
  name: string;
  frequency: string;
  assignedTo?: string;
  assignedToName?: string;
  createdBy?: string;
  createdAt?: any;
};

type Completion = {
  id: string;
  choreId: string;
  choreName: string;
  completedBy?: string;
  completedByName?: string;
  completedAt?: any;
};

const COMMON_CHORES = [
  "Wash dishes",
  "Load dishwasher",
  "Unload dishwasher",
  "Wipe kitchen counters",
  "Clean kitchen",
  "Take out trash",
  "Take out recycling",
  "Vacuum",
  "Sweep floors",
  "Mop floors",
  "Clean bathroom",
  "Clean toilet",
  "Clean shower",
  "Clean sinks",
  "Dust",
  "Change bed sheets",
  "Do laundry",
  "Fold laundry",
  "Put laundry away",
  "Clean living room",
  "Clean bedroom",
  "Water plants",
  "Feed pets",
  "Walk the dog",
  "Clean litter box",
  "Buy groceries",
  "Other",
];

const FREQUENCIES = [
  "Daily",
  "Several times a week",
  "Weekly",
  "Every 2 weeks",
  "Monthly",
  "Custom",
];

export default function ChoresScreen() {
  const { user } = useAuth();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [chores, setChores] = useState<Chore[]>([]);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<"main" | "add" | "choose">(
    "main"
  );

  const [selectedChore, setSelectedChore] = useState("");
  const [customChore, setCustomChore] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);

  const [frequency, setFrequency] = useState("Weekly");
  const [customDays, setCustomDays] = useState("7");

  const [assignedTo, setAssignedTo] = useState("everyone");
  const [assignedToName, setAssignedToName] = useState("Everyone");

  const [searchText, setSearchText] = useState("");
  const [saving, setSaving] = useState(false);

  const currentUserName =
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "House member";

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadUser = async () => {
      try {
        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        if (!snapshot.exists()) {
          setLoading(false);
          return;
        }

        const data = snapshot.data();

        if (data.houseId) {
          setHouseId(data.houseId);
        } else {
          setLoading(false);
        }
      } catch (error) {
        console.error("Error loading user:", error);
        setLoading(false);
      }
    };

    loadUser();
  }, [user]);

  useEffect(() => {
    if (!houseId) return;

    const membersRef = collection(
      db,
      "houses",
      houseId,
      "members"
    );

    const unsubscribe = onSnapshot(
      membersRef,
      (snapshot) => {
        const memberList: Member[] = snapshot.docs.map(
          (memberDoc) => ({
            id: memberDoc.id,
            ...memberDoc.data(),
          })
        );

        setMembers(memberList);
      },
      (error) => {
        console.error("Error loading members:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  useEffect(() => {
    if (!houseId) return;

    const choresRef = collection(
      db,
      "houses",
      houseId,
      "chores"
    );

    const unsubscribe = onSnapshot(
      choresRef,
      (snapshot) => {
        const choreList: Chore[] = snapshot.docs.map(
          (choreDoc) => ({
            id: choreDoc.id,
            ...choreDoc.data(),
          })
        ) as Chore[];

        choreList.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() || 0;
          const bTime = b.createdAt?.toMillis?.() || 0;

          return bTime - aTime;
        });

        setChores(choreList);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading chores:", error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [houseId]);

  useEffect(() => {
    if (!houseId) return;

    const completionsRef = collection(
      db,
      "houses",
      houseId,
      "choreCompletions"
    );

    const unsubscribe = onSnapshot(
      completionsRef,
      (snapshot) => {
        const completionList: Completion[] =
          snapshot.docs.map((completionDoc) => ({
            id: completionDoc.id,
            ...completionDoc.data(),
          })) as Completion[];

        completionList.sort((a, b) => {
          const aTime =
            a.completedAt?.toMillis?.() || 0;
          const bTime =
            b.completedAt?.toMillis?.() || 0;

          return bTime - aTime;
        });

        setCompletions(completionList);
      },
      (error) => {
        console.error(
          "Error loading chore history:",
          error
        );
      }
    );

    return unsubscribe;
  }, [houseId]);

  const filteredChores = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    if (!search) {
      return COMMON_CHORES;
    }

    return COMMON_CHORES.filter((chore) =>
      chore.toLowerCase().includes(search)
    );
  }, [searchText]);

  /*
   * Find the most recent completion for a chore.
   */
  const latestCompletionForChore = (
    choreId: string
  ): Completion | null => {
    const matching = completions.filter(
      (completion) =>
        completion.choreId === choreId &&
        completion.completedAt
    );

    if (matching.length === 0) {
      return null;
    }

    return matching.reduce((latest, current) => {
      const latestTime =
        latest.completedAt?.toMillis?.() || 0;
      const currentTime =
        current.completedAt?.toMillis?.() || 0;

      return currentTime > latestTime
        ? current
        : latest;
    });
  };

  /*
   * Work out how many days should pass before
   * a recurring chore is due again.
   */
  const getFrequencyDays = (chore: Chore) => {
    switch (chore.frequency) {
      case "Daily":
        return 1;

      case "Several times a week":
        return 2;

      case "Weekly":
        return 7;

      case "Every 2 weeks":
        return 14;

      case "Monthly":
        return 30;

      default:
        return 7;
    }
  };

  /*
   * Calculate the next date a chore should be due.
   */
  const getNextDueDate = (chore: Chore) => {
    const latest = latestCompletionForChore(chore.id);

    if (!latest?.completedAt) {
      return null;
    }

    const completedDate =
      latest.completedAt?.toDate?.();

    if (!completedDate) {
      return null;
    }

    const nextDate = new Date(completedDate);

    if (chore.frequency === "Monthly") {
      nextDate.setMonth(nextDate.getMonth() + 1);
      return nextDate;
    }

    const days = getFrequencyDays(chore);

    nextDate.setDate(
      nextDate.getDate() + days
    );

    return nextDate;
  };

  /*
   * A chore is due when:
   * - it has never been completed, OR
   * - its next due date has arrived.
   */
  const isChoreDue = (chore: Chore) => {
    const latest = latestCompletionForChore(
      chore.id
    );

    if (!latest) {
      return true;
    }

    const nextDueDate = getNextDueDate(chore);

    if (!nextDueDate) {
      return true;
    }

    return nextDueDate.getTime() <= Date.now();
  };

  const dueChores = useMemo(() => {
    return chores.filter(isChoreDue);
  }, [chores, completions]);

  const upcomingChores = useMemo(() => {
    return chores.filter(
      (chore) => !isChoreDue(chore)
    );
  }, [chores, completions]);

  const resetForm = () => {
    setSelectedChore("");
    setCustomChore("");
    setShowCustomInput(false);
    setFrequency("Weekly");
    setCustomDays("7");
    setAssignedTo("everyone");
    setAssignedToName("Everyone");
    setSearchText("");
  };

  const chooseChore = (chore: string) => {
    if (chore === "Other") {
      setSelectedChore("");
      setShowCustomInput(true);
      setScreen("add");
      return;
    }

    setSelectedChore(chore);
    setShowCustomInput(false);
    setScreen("add");
  };

  const addChore = async () => {
    if (!user || !houseId) {
      Alert.alert(
        "No house",
        "You need to be in a house before adding chores."
      );
      return;
    }

    const finalName = (
      showCustomInput ? customChore : selectedChore
    ).trim();

    if (!finalName) {
      Alert.alert(
        "Choose a chore",
        "Please choose a chore or enter your own."
      );
      return;
    }

    if (
      frequency === "Custom" &&
      (!customDays ||
        Number(customDays) < 1 ||
        Number.isNaN(Number(customDays)))
    ) {
      Alert.alert(
        "Custom frequency",
        "Please enter a number of days."
      );
      return;
    }

    try {
      setSaving(true);

      await addDoc(
        collection(
          db,
          "houses",
          houseId,
          "chores"
        ),
        {
          name: finalName,
          frequency,
          customDays:
            frequency === "Custom"
              ? Number(customDays)
              : null,
          assignedTo,
          assignedToName,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        }
      );

      resetForm();
      setScreen("main");
    } catch (error) {
      console.error("Error adding chore:", error);

      Alert.alert(
        "Couldn't add chore",
        "Something went wrong saving this chore."
      );
    } finally {
      setSaving(false);
    }
  };

  const completeChore = async (chore: Chore) => {
    if (!user || !houseId) {
      Alert.alert(
        "Error",
        "We couldn't find your house."
      );
      return;
    }

    try {
      console.log("DONE PRESSED:", chore.name);

      await addDoc(
        collection(
          db,
          "houses",
          houseId,
          "choreCompletions"
        ),
        {
          choreId: chore.id,
          choreName: chore.name,
          completedBy: user.uid,
          completedByName: currentUserName,
          completedAt: serverTimestamp(),
        }
      );

      Alert.alert(
        "Chore completed",
        `${chore.name} was marked done.`
      );
    } catch (error) {
      console.error(
        "Error completing chore:",
        error
      );

      Alert.alert(
        "Couldn't mark as done",
        "The button worked, but Firestore wouldn't save the completion. Check your Firestore rules."
      );
    }
  };

  const deleteChore = (chore: Chore) => {
    if (!houseId) return;

    Alert.alert(
      "Delete chore?",
      `Remove "${chore.name}" from your chores?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(
                doc(
                  db,
                  "houses",
                  houseId,
                  "chores",
                  chore.id
                )
              );
            } catch (error) {
              console.error(
                "Error deleting chore:",
                error
              );
            }
          },
        },
      ]
    );
  };

  const renderChoreCard = (chore: Chore) => {
    const nextDueDate = getNextDueDate(chore);

    return (
      <View
        key={chore.id}
        style={styles.choreCard}
      >
        <View style={styles.choreTop}>
          <View style={styles.choreInfo}>
            <Text style={styles.choreName}>
              {chore.name}
            </Text>

            <Text style={styles.choreDetails}>
              {chore.frequency}
              {"  •  "}
              {chore.assignedToName ||
                "Everyone"}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.doneButton}
            onPress={() =>
              completeChore(chore)
            }
            activeOpacity={0.6}
          >
            <Text style={styles.doneButtonText}>
              ✓ Done
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => deleteChore(chore)}
          activeOpacity={0.6}
        >
          <Text style={styles.deleteText}>
            Delete chore
          </Text>
        </TouchableOpacity>

        {nextDueDate && (
          <Text style={styles.nextDueText}>
            Next due{" "}
            {formatFullDate(nextDueDate)}
          </Text>
        )}
      </View>
    );
  };

  const renderUpcomingCard = (chore: Chore) => {
    const nextDueDate = getNextDueDate(chore);

    return (
      <View
        key={chore.id}
        style={styles.upcomingCard}
      >
        <View style={styles.upcomingCheck}>
          <Text style={styles.upcomingCheckText}>
            ✓
          </Text>
        </View>

        <View style={styles.upcomingInfo}>
          <Text style={styles.upcomingName}>
            {chore.name}
          </Text>

          <Text style={styles.upcomingDetails}>
            {chore.frequency}
            {"  •  "}
            {chore.assignedToName ||
              "Everyone"}
          </Text>

          {nextDueDate && (
            <Text style={styles.upcomingDate}>
              Due {formatFullDate(nextDueDate)}
            </Text>
          )}
        </View>
      </View>
    );
  };

  if (screen === "main") {
    if (loading) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.loading}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>
              Loading chores...
            </Text>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container}>
          <ScrollView
            contentContainerStyle={
              styles.content
            }
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>
                  Chores
                </Text>

                <Text style={styles.subtitle}>
                  Keep the house running smoothly
                </Text>
              </View>

              <TouchableOpacity
                style={styles.addButton}
                onPress={() => {
                  resetForm();
                  setScreen("add");
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.addButtonPlus}>
                  +
                </Text>

                <Text style={styles.addButtonText}>
                  Add Chore
                </Text>
              </TouchableOpacity>
            </View>

            {chores.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>
                  🧹
                </Text>

                <Text style={styles.emptyTitle}>
                  No chores yet
                </Text>

                <Text style={styles.emptyText}>
                  Add chores for your house and
                  assign them to everyone or a
                  specific person.
                </Text>

                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => {
                    resetForm();
                    setScreen("add");
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={styles.emptyButtonText}
                  >
                    Add your first chore
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>
                    Due Now
                  </Text>

                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>
                      {dueChores.length}
                    </Text>
                  </View>
                </View>

                {dueChores.length === 0 ? (
                  <View
                    style={styles.allDoneCard}
                  >
                    <Text
                      style={styles.allDoneEmoji}
                    >
                      🎉
                    </Text>

                    <View>
                      <Text
                        style={styles.allDoneTitle}
                      >
                        All caught up!
                      </Text>

                      <Text
                        style={styles.allDoneText}
                      >
                        Nothing needs to be done
                        right now.
                      </Text>
                    </View>
                  </View>
                ) : (
                  dueChores.map(renderChoreCard)
                )}

                {upcomingChores.length > 0 && (
                  <View style={styles.upcomingSection}>
                    <View
                      style={
                        styles.sectionHeaderRow
                      }
                    >
                      <Text
                        style={styles.sectionTitle}
                      >
                        Upcoming
                      </Text>

                      <View
                        style={
                          styles.futureBadge
                        }
                      >
                        <Text
                          style={
                            styles.futureBadgeText
                          }
                        >
                          {upcomingChores.length}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={styles.sectionDescription}
                    >
                      Recurring chores that have
                      already been completed.
                    </Text>

                    {upcomingChores.map(
                      renderUpcomingCard
                    )}
                  </View>
                )}
              </>
            )}

            {completions.length > 0 && (
              <View style={styles.historySection}>
                <Text style={styles.sectionTitle}>
                  History
                </Text>

                <Text
                  style={styles.sectionDescription}
                >
                  See who completed each chore
                  and when.
                </Text>

                {completions.map((completion) => (
                  <View
                    key={completion.id}
                    style={styles.historyCard}
                  >
                    <View
                      style={styles.historyIcon}
                    >
                      <Text>✓</Text>
                    </View>

                    <View
                      style={styles.historyInfo}
                    >
                      <Text
                        style={styles.historyName}
                      >
                        {completion.choreName}
                      </Text>

                      <Text
                        style={
                          styles.historyDetails
                        }
                      >
                        {completion.completedByName ||
                          "House member"}
                        {" • "}
                        {formatDate(
                          completion.completedAt
                        )}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </>
    );
  }

  if (screen === "choose") {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container}>
          <View style={styles.screenHeader}>
            <TouchableOpacity
              onPress={() => setScreen("add")}
              activeOpacity={0.6}
            >
              <Text style={styles.cancelText}>
                Cancel
              </Text>
            </TouchableOpacity>

            <Text style={styles.screenTitle}>
              Choose a chore
            </Text>

            <View
              style={styles.headerSpacer}
            />
          </View>

          <View
            style={styles.searchContainer}
          >
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Search chores..."
              placeholderTextColor="#999"
              style={styles.searchInput}
            />
          </View>

          <ScrollView
            contentContainerStyle={
              styles.pickerContent
            }
            keyboardShouldPersistTaps="handled"
          >
            {filteredChores.map((chore) => (
              <TouchableOpacity
                key={chore}
                style={styles.choreOption}
                onPress={() =>
                  chooseChore(chore)
                }
                activeOpacity={0.6}
              >
                <Text
                  style={
                    styles.choreOptionText
                  }
                >
                  {chore === "Other"
                    ? "＋ Other"
                    : chore}
                </Text>

                <Text style={styles.chevron}>
                  ›
                </Text>
              </TouchableOpacity>
            ))}

            {filteredChores.length === 0 && (
              <View style={styles.noResults}>
                <Text
                  style={styles.noResultsText}
                >
                  No matching chores.
                </Text>

                <TouchableOpacity
                  style={styles.otherButton}
                  onPress={() => {
                    setSelectedChore("");
                    setShowCustomInput(true);
                    setScreen("add");
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={styles.otherButtonText}
                  >
                    Create a custom chore
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.screenHeader}>
            <TouchableOpacity
              onPress={() => {
                resetForm();
                setScreen("main");
              }}
              activeOpacity={0.6}
            >
              <Text style={styles.cancelText}>
                Cancel
              </Text>
            </TouchableOpacity>

            <Text style={styles.screenTitle}>
              Add chore
            </Text>

            <View
              style={styles.headerSpacer}
            />
          </View>

          <Text style={styles.formLabel}>
            CHORE
          </Text>

          <TouchableOpacity
            style={styles.chooseButton}
            onPress={() => {
              setSearchText("");
              setScreen("choose");
            }}
            activeOpacity={0.7}
          >
            <View>
              <Text
                style={
                  styles.chooseButtonTitle
                }
              >
                {showCustomInput
                  ? "Custom chore"
                  : selectedChore ||
                    "Choose a chore"}
              </Text>

              <Text
                style={
                  styles.chooseButtonSubtitle
                }
              >
                Tap to choose from common
                chores
              </Text>
            </View>

            <Text style={styles.chevron}>
              ›
            </Text>
          </TouchableOpacity>

          {showCustomInput && (
            <>
              <Text style={styles.formLabel}>
                YOUR CHORE
              </Text>

              <TextInput
                value={customChore}
                onChangeText={setCustomChore}
                placeholder="e.g. Clean out the fridge"
                placeholderTextColor="#999"
                style={styles.textInput}
              />
            </>
          )}

          <Text style={styles.formLabel}>
            FREQUENCY
          </Text>

          <View style={styles.optionGrid}>
            {FREQUENCIES.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.frequencyOption,
                  frequency === option &&
                    styles.frequencyOptionSelected,
                ]}
                onPress={() =>
                  setFrequency(option)
                }
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.frequencyText,
                    frequency === option &&
                      styles.frequencyTextSelected,
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {frequency === "Custom" && (
            <>
              <Text style={styles.formLabel}>
                EVERY HOW MANY DAYS?
              </Text>

              <TextInput
                value={customDays}
                onChangeText={setCustomDays}
                placeholder="7"
                placeholderTextColor="#999"
                keyboardType="number-pad"
                style={styles.textInput}
              />

              <Text style={styles.helperText}>
                For example, enter 3 for every
                3 days.
              </Text>
            </>
          )}

          <Text style={styles.formLabel}>
            ASSIGN TO
          </Text>

          <TouchableOpacity
            style={[
              styles.assignOption,
              assignedTo === "everyone" &&
                styles.assignOptionSelected,
            ]}
            onPress={() => {
              setAssignedTo("everyone");
              setAssignedToName("Everyone");
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.assignText,
                assignedTo === "everyone" &&
                  styles.assignTextSelected,
              ]}
            >
              Everyone
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.assignOption,
              assignedTo === "unassigned" &&
                styles.assignOptionSelected,
            ]}
            onPress={() => {
              setAssignedTo("unassigned");
              setAssignedToName("Unassigned");
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.assignText,
                assignedTo === "unassigned" &&
                  styles.assignTextSelected,
              ]}
            >
              Unassigned
            </Text>
          </TouchableOpacity>

          {members.map((member) => (
            <TouchableOpacity
              key={member.id}
              style={[
                styles.assignOption,
                assignedTo ===
                  (member.userId || member.id) &&
                  styles.assignOptionSelected,
              ]}
              onPress={() => {
                setAssignedTo(
                  member.userId || member.id
                );

                setAssignedToName(
                  member.name ||
                    member.email ||
                    "House member"
                );
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.assignText,
                  assignedTo ===
                    (member.userId ||
                      member.id) &&
                    styles.assignTextSelected,
                ]}
              >
                {member.name ||
                  member.email ||
                  "House member"}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={[
              styles.saveButton,
              saving &&
                styles.saveButtonDisabled,
            ]}
            onPress={addChore}
            disabled={saving}
            activeOpacity={0.7}
          >
            <Text style={styles.saveButtonText}>
              {saving
                ? "Saving..."
                : "Save Chore"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

function formatDate(value: any) {
  if (!value) {
    return "Just now";
  }

  let date: Date;

  if (value?.toDate) {
    date = value.toDate();
  } else if (value instanceof Date) {
    date = value;
  } else {
    return "Just now";
  }

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatFullDate(date: Date) {
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F5",
  },

  content: {
    padding: 20,
    paddingBottom: 50,
  },

  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: "#777",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },

  headerText: {
    flex: 1,
    paddingRight: 12,
  },

  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#111",
  },

  subtitle: {
    marginTop: 5,
    color: "#777",
    fontSize: 14,
  },

  addButton: {
    backgroundColor: "#111",
    minWidth: 118,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonPlus: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "400",
    lineHeight: 23,
  },

  addButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#111",
  },

  countBadge: {
    marginLeft: 9,
    minWidth: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
  },

  countText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  futureBadge: {
    marginLeft: 9,
    minWidth: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: "#E5E5E0",
    alignItems: "center",
    justifyContent: "center",
  },

  futureBadgeText: {
    color: "#555",
    fontSize: 13,
    fontWeight: "700",
  },

  sectionDescription: {
    color: "#888",
    fontSize: 13,
    lineHeight: 19,
    marginTop: -5,
    marginBottom: 12,
  },

  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    marginTop: 10,
  },

  emptyEmoji: {
    fontSize: 42,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: "#111",
  },

  emptyText: {
    textAlign: "center",
    color: "#777",
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 20,
  },

  emptyButton: {
    backgroundColor: "#111",
    borderRadius: 13,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },

  emptyButtonText: {
    color: "#fff",
    fontWeight: "700",
  },

  allDoneCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },

  allDoneEmoji: {
    fontSize: 32,
    marginRight: 14,
  },

  allDoneTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
  },

  allDoneText: {
    color: "#888",
    marginTop: 3,
    fontSize: 13,
  },

  choreCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 17,
    marginBottom: 12,
  },

  choreTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  choreInfo: {
    flex: 1,
    paddingRight: 12,
  },

  choreName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111",
  },

  choreDetails: {
    marginTop: 5,
    color: "#777",
    fontSize: 13,
  },

  doneButton: {
    backgroundColor: "#111",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },

  doneButtonText: {
    color: "#fff",
    fontWeight: "700",
  },

  deleteText: {
    color: "#999",
    fontSize: 12,
    marginTop: 14,
  },

  nextDueText: {
    color: "#999",
    fontSize: 12,
    marginTop: 10,
  },

  upcomingSection: {
    marginTop: 25,
  },

  upcomingCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
  },

  upcomingCheck: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E8E8E3",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  upcomingCheckText: {
    color: "#777",
    fontWeight: "700",
  },

  upcomingInfo: {
    flex: 1,
  },

  upcomingName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
  },

  upcomingDetails: {
    color: "#888",
    fontSize: 12,
    marginTop: 3,
  },

  upcomingDate: {
    color: "#555",
    fontSize: 12,
    marginTop: 5,
    fontWeight: "600",
  },

  historySection: {
    marginTop: 30,
  },

  historyCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
  },

  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#E8E8E3",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  historyInfo: {
    flex: 1,
  },

  historyName: {
    fontWeight: "600",
    color: "#222",
  },

  historyDetails: {
    color: "#888",
    fontSize: 12,
    marginTop: 3,
  },

  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18,
  },

  screenTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#111",
  },

  cancelText: {
    color: "#555",
    fontSize: 15,
    fontWeight: "600",
  },

  headerSpacer: {
    width: 55,
  },

  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },

  searchInput: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
    color: "#111",
  },

  pickerContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  choreOption: {
    backgroundColor: "#fff",
    borderRadius: 15,
    paddingHorizontal: 17,
    paddingVertical: 17,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  choreOptionText: {
    fontSize: 16,
    color: "#111",
    fontWeight: "600",
  },

  chevron: {
    fontSize: 26,
    color: "#999",
  },

  noResults: {
    alignItems: "center",
    paddingTop: 30,
  },

  noResultsText: {
    color: "#777",
    marginBottom: 15,
  },

  otherButton: {
    backgroundColor: "#111",
    borderRadius: 13,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },

  otherButtonText: {
    color: "#fff",
    fontWeight: "700",
  },

  formLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#777",
    marginTop: 18,
    marginBottom: 9,
  },

  chooseButton: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  chooseButtonTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
  },

  chooseButtonSubtitle: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
  },

  textInput: {
    backgroundColor: "#fff",
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#111",
  },

  helperText: {
    color: "#888",
    fontSize: 12,
    marginTop: 7,
  },

  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  frequencyOption: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 2,
  },

  frequencyOptionSelected: {
    backgroundColor: "#111",
  },

  frequencyText: {
    color: "#555",
    fontSize: 13,
    fontWeight: "600",
  },

  frequencyTextSelected: {
    color: "#fff",
  },

  assignOption: {
    backgroundColor: "#fff",
    borderRadius: 13,
    padding: 15,
    marginBottom: 8,
  },

  assignOptionSelected: {
    backgroundColor: "#111",
  },

  assignText: {
    color: "#444",
    fontWeight: "600",
  },

  assignTextSelected: {
    color: "#fff",
  },

  saveButton: {
    backgroundColor: "#111",
    borderRadius: 15,
    paddingVertical: 17,
    alignItems: "center",
    marginTop: 30,
  },

  saveButtonDisabled: {
    opacity: 0.5,
  },

  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});