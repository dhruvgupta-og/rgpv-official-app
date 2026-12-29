import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme";
import type { Branch, Subject } from "@/lib/rgpv-data";
import { branchPath, subjectPath } from "@shared/web-links";
import { BranchIcon } from "./branch-icon";
import { Breadcrumbs, PageHead, SectionHeading, StateBox, WebPage, useWebStyles } from "./ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

function useDirectoryData() {
  const branches = useQuery<Branch[]>({ queryKey: ["/api/branches"] });
  const subjects = useQuery<Subject[]>({ queryKey: ["/api/subjects"] });
  return {
    branches: branches.data || [],
    subjects: subjects.data || [],
    loading: branches.isLoading || subjects.isLoading,
  };
}

/** Every subject, grouped by branch and semester, with search by name or code. */
export function WebAllSubjects() {
  const { colors } = useTheme();
  const s = useWebStyles();
  const { branches, subjects, loading } = useDirectoryData();
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<string | null>(null);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (x: Subject) => !q || x.name.toLowerCase().includes(q) || x.code.toLowerCase().includes(q);
    return branches
      .filter((b) => !branchFilter || b.id === branchFilter)
      .map((b) => ({
        branch: b,
        sems: SEMESTERS.map((sem) => ({
          sem,
          list: subjects
            .filter((x) => x.branchId === b.id && Number(x.semester) === sem && match(x))
            .sort((a, c) => a.code.localeCompare(c.code)),
        })).filter((g) => g.list.length),
      }))
      .filter((g) => g.sems.length);
  }, [branches, subjects, query, branchFilter]);
  const total = groups.reduce((n, g) => n + g.sems.reduce((m, x) => m + x.list.length, 0), 0);

  return (
    <WebPage>
      <PageHead
        title="All RGPV subjects – syllabus and previous year papers"
        description={`Every RGPV B.Tech subject (${subjects.length}) by branch and semester. Find yours by name or code to open its syllabus, papers and important questions.`}
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "All subjects" }]} />
      <Text style={s.h1}>All subjects</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>{subjects.length} subjects across {branches.length} branches. Find yours by name or code.</Text>

      <View style={[s.card, { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 48, marginTop: 18 }]}>
        <Feather name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by subject name or code, e.g. CS-402 or Operating Systems"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, fontFamily: "Inter_400Regular", fontSize: 15, color: colors.text, outlineStyle: "none" } as any}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query ? (
          <Pressable onPress={() => setQuery("")}>
            <Feather name="x" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {[null, ...branches.map((b) => b.id)].map((id) => {
          const active = branchFilter === id;
          const label = id ? branches.find((b) => b.id === id)?.shortName || id : "All branches";
          return (
            <Pressable
              key={String(id)}
              onPress={() => setBranchFilter(id)}
              style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.cardBorder, backgroundColor: active ? colors.primary + "1F" : colors.card }}
            >
              <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 13, color: active ? colors.primary : colors.text }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : total === 0 ? (
        <View style={{ marginTop: 24 }}>
          <StateBox icon="search" title="No subjects found" body="Try a shorter search, or a subject code like CS-402." />
        </View>
      ) : (
        groups.map(({ branch, sems }) => (
          <View key={branch.id}>
            <SectionHeading
              title={`${branch.shortName} · ${branch.name}`}
              right={
                <Pressable onPress={() => router.push(branchPath(branch.id) as any)}>
                  <Text style={s.link}>Branch page →</Text>
                </Pressable>
              }
            />
            <View style={s.grid}>
              {sems.map(({ sem, list }) => (
                <View key={sem} style={[s.card, { padding: 16, gap: 8, flexBasis: 320, flexGrow: 1 }]}>
                  <Pressable onPress={() => router.push(branchPath(branch.id, sem) as any)}>
                    <Text style={[s.strong, { color: colors.primary }]}>Semester {sem}</Text>
                  </Pressable>
                  {list.map((x) => (
                    <Pressable key={x.id} onPress={() => router.push(subjectPath(x) as any)} style={({ hovered }: any) => [{ flexDirection: "row", gap: 10, paddingVertical: 3 }, hovered && { opacity: 0.75 }]}>
                      <Text style={[s.muted, { width: 72, fontFamily: "Inter_600SemiBold" }]}>{x.code}</Text>
                      <Text style={[s.body, { flex: 1, color: colors.text }]}>{x.name}</Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </WebPage>
  );
}

/** Semesters 1 to 8, each linking to every branch's subjects for that semester. */
export function WebSemesters() {
  const { colors } = useTheme();
  const s = useWebStyles();
  const { branches, subjects, loading } = useDirectoryData();

  return (
    <WebPage>
      <PageHead
        title="RGPV B.Tech semesters 1 to 8 – subjects by branch"
        description="Pick a semester and branch to see every RGPV B.Tech subject with its syllabus, previous year papers and important questions."
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Semesters" }]} />
      <Text style={s.h1}>Semesters</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>Pick your semester, then your branch.</Text>
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        SEMESTERS.map((sem) => (
          <View key={sem} nativeID={`sem-${sem}`}>
            <SectionHeading title={`Semester ${sem}`} subtitle={sem <= 2 ? "First year, mostly common to all branches" : undefined} />
            <View style={s.grid}>
              {branches.map((b) => {
                const count = subjects.filter((x) => x.branchId === b.id && Number(x.semester) === sem).length;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => router.push(branchPath(b.id, sem) as any)}
                    style={({ hovered }: any) => [s.card, { flexBasis: 220, flexGrow: 1, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }, hovered && { borderColor: colors.primary }]}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary + "1A" }}>
                      <BranchIcon icon={b.icon} color={colors.primary} size={17} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.strong}>{b.shortName}</Text>
                      <Text style={s.muted}>{count ? `${count} subjects` : "Coming soon"}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))
      )}
    </WebPage>
  );
}
