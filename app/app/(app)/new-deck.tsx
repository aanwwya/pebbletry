import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View
} from "react-native";
import { router } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth";
import { copy } from "@/copy";
import { invalidateLearningData, queryKeys, useCreateDeck } from "@/hooks";
import { ApiError, messageForError } from "@/lib/api";
import { formatFileSize } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";
import {
  AppText,
  Button,
  ErrorBanner,
  Field,
  PebbleInput,
  Screen,
  TopBar
} from "@/components/ui";
import { PebbleCompanion } from "@/components/PebbleCompanion";

const MAX_CHARACTERS = 50_000;
const MIN_CHARACTERS = 500;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

interface PickedPdf {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

export default function NewDeckScreen() {
  const { account } = useAuth();
  const queryClient = useQueryClient();
  const createDeck = useCreateDeck();

  const [title, setTitle] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [buildingLine, setBuildingLine] = useState(0);

  const building = createDeck.isPending || redirecting;

  useEffect(() => {
    if (!createDeck.isPending || redirecting) {
      return undefined;
    }
    const timer = setInterval(() => {
      setBuildingLine((current) => (current + 1) % copy.newDeck.buildingLines.length);
    }, 1600);
    return () => clearInterval(timer);
  }, [createDeck.isPending, redirecting]);

  const pickPdf = async () => {
    setFileError(null);
    setGeneralError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
        multiple: false
      });
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }
      const asset = result.assets[0];
      const name = asset.name ?? "material.pdf";
      const type = asset.mimeType ?? "application/pdf";
      const isPdf = name.toLowerCase().endsWith(".pdf") || type === "application/pdf";
      if (!isPdf) {
        setFileError(copy.newDeck.pdfErrorType);
        return;
      }
      if (asset.size && asset.size > MAX_PDF_BYTES) {
        setFileError(copy.newDeck.pdfErrorSize);
        return;
      }
      setPdf({ uri: asset.uri, name, type: "application/pdf", size: asset.size });
    } catch {
      setFileError(copy.errors.storage_failed);
    }
  };

  const removePdf = () => {
    setPdf(null);
    setFileError(null);
    setGeneralError(null);
  };

  const build = async () => {
    if (building || !account) {
      return;
    }
    const trimmedText = pastedText.trim();
    let invalid = false;
    setGeneralError(null);
    if (!trimmedText && !pdf) {
      setGeneralError(copy.newDeck.validationEmpty);
      return;
    }
    if (pastedText.length > MAX_CHARACTERS) {
      setTextError(copy.newDeck.validationCharLimit);
      invalid = true;
    } else if (!pdf && trimmedText.length > 0 && trimmedText.length < MIN_CHARACTERS) {
      setTextError(copy.errors.material_too_short);
      invalid = true;
    } else {
      setTextError(null);
    }
    if (invalid) {
      return;
    }
    setBuildingLine(0);
    try {
      const deck = await createDeck.mutateAsync({
        pastedText: trimmedText ? pastedText : undefined,
        title: title.trim() ? title.trim() : undefined,
        file: pdf ?? undefined
      });
      setRedirecting(true);
      queryClient.setQueryData(queryKeys(account.id).deck(deck.id), deck);
      void invalidateLearningData(queryClient, account.id, deck.id);
      router.replace({
        pathname: "/decks/[id]",
        params: { id: deck.id, fresh: "1" }
      });
    } catch (caught) {
      const fallback =
        caught instanceof ApiError && caught.code === "insufficient_grounded_cards"
          ? copy.errors.insufficient_grounded_cards
          : copy.errors.generation_failed;
      setGeneralError(messageForError(caught, fallback));
    }
  };

  if (building) {
    return (
      <Screen scroll={false} contentStyle={styles.buildingWrap}>
        <View style={styles.buildingArt}>
          <View style={styles.buildingOrb} />
          <PebbleCompanion pose="thinking" size={188} />
        </View>
        <View style={styles.buildingCopy}>
          <AppText variant="eyebrow" color={colors.moss} align="center">
            {copy.newDeck.eyebrow}
          </AppText>
          <AppText variant="title" align="center">
            {copy.newDeck.buildingTitle}
          </AppText>
          <View style={styles.buildingLineRow}>
            <ActivityIndicator color={colors.moss} size="small" />
            <AppText variant="body" color={colors.inkSoft} style={styles.grow}>
              {copy.newDeck.buildingLines[buildingLine]}
            </AppText>
          </View>
          <AppText variant="caption" color={colors.inkFaint} align="center">
            {copy.newDeck.buildingNote}
          </AppText>
        </View>
      </Screen>
    );
  }

  const overLimit = pastedText.length > MAX_CHARACTERS;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen
        contentStyle={styles.content}
        footer={
          <View style={styles.footer}>
            {generalError ? <ErrorBanner message={generalError} /> : null}
            <Button
              label={copy.newDeck.build}
              icon="sparkles-outline"
              onPress={() => {
                void build();
              }}
            />
          </View>
        }
      >
        <TopBar title="" />

        <View style={styles.heading}>
          <AppText variant="eyebrow" color={colors.moss}>
            {copy.newDeck.eyebrow}
          </AppText>
          <AppText variant="title">{copy.newDeck.title}</AppText>
          <AppText variant="body" color={colors.inkSoft}>
            {copy.newDeck.subtitle}
          </AppText>
        </View>

        <Field label={copy.newDeck.titleLabel} optional>
          <PebbleInput
            value={title}
            onChangeText={setTitle}
            placeholder={copy.newDeck.titlePlaceholder}
            maxLength={120}
            returnKeyType="done"
          />
        </Field>

        <View style={styles.field}>
          <View style={styles.fieldTopRow}>
            <AppText variant="label">{copy.newDeck.pasteLabel}</AppText>
            <AppText
              variant="caption"
              color={overLimit ? colors.danger : colors.inkFaint}
            >
              {copy.newDeck.charCountLabel(pastedText.length)}
            </AppText>
          </View>
          <PebbleInput
            value={pastedText}
            onChangeText={(value) => {
              setPastedText(value);
              if (textError) {
                setTextError(null);
              }
              if (generalError) {
                setGeneralError(null);
              }
            }}
            placeholder={copy.newDeck.pastePlaceholder}
            multiline
            autoCapitalize="sentences"
            hasError={Boolean(textError) || overLimit}
          />
          <AppText
            variant="caption"
            color={textError ? colors.danger : colors.inkSoft}
          >
            {textError ?? copy.newDeck.pasteHint}
          </AppText>
        </View>

        <View style={styles.field}>
          <AppText variant="label">{copy.newDeck.pdfLabel}</AppText>
          {pdf ? (
            <View style={styles.pdfCard}>
              <View style={styles.pdfIcon}>
                <Ionicons name="document-text-outline" size={22} color={colors.clayDeep} />
              </View>
              <View style={styles.grow}>
                <AppText variant="label" numberOfLines={1}>
                  {pdf.name}
                </AppText>
                <AppText variant="caption" color={colors.inkSoft}>
                  {copy.newDeck.pdfSelected}
                  {pdf.size ? ` · ${formatFileSize(pdf.size)}` : ""}
                </AppText>
              </View>
            </View>
          ) : null}
          <View style={styles.pdfActions}>
            <Button
              label={pdf ? copy.newDeck.changePdf : copy.newDeck.pdfEmpty}
              icon="cloud-upload-outline"
              variant="secondary"
              size="sm"
              onPress={() => {
                void pickPdf();
              }}
              style={styles.grow}
            />
            {pdf ? (
              <Button
                label={copy.newDeck.removePdf}
                variant="quiet"
                size="sm"
                fullWidth={false}
                onPress={removePdf}
              />
            ) : null}
          </View>
          <AppText variant="caption" color={fileError ? colors.danger : colors.inkSoft}>
            {fileError ?? copy.newDeck.pdfHint}
          </AppText>
        </View>

        <View style={styles.materialNote}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.mossDeep} />
          <AppText variant="caption" color={colors.mossDeep} style={styles.grow}>
            {copy.newDeck.materialNote}
          </AppText>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper
  },
  grow: {
    flex: 1
  },
  content: {
    gap: spacing.xl
  },
  heading: {
    gap: spacing.sm
  },
  field: {
    gap: spacing.sm
  },
  fieldTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md
  },
  pdfCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.claySoft,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#EBC7B8"
  },
  pdfIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center"
  },
  pdfActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  materialNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.mossSoft,
    borderRadius: radius.md,
    padding: spacing.md
  },
  footer: {
    gap: spacing.sm
  },
  buildingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xl,
    paddingVertical: spacing.xxl
  },
  buildingArt: {
    width: 220,
    height: 200,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden"
  },
  buildingOrb: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.mossSoft,
    bottom: -52
  },
  buildingCopy: {
    gap: spacing.md,
    alignItems: "center",
    paddingHorizontal: spacing.lg
  },
  buildingLineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignSelf: "stretch"
  }
});
