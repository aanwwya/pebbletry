import React from "react";
import { StyleProp, View, ViewStyle } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { CompanionPose } from "@/types";

interface PebbleCompanionProps {
  pose?: CompanionPose;
  size?: number;
  style?: StyleProp<ViewStyle>;
  decorative?: boolean;
}

const palette = {
  fur: "#B98A62",
  furDark: "#A37450",
  furLight: "#D8B58E",
  belly: "#E3C9A9",
  muzzle: "#DDB995",
  earInner: "#C89A72",
  ink: "#342A22",
  nose: "#4A372C",
  mouth: "#6A4634",
  blush: "#E39B84",
  leaf: "#5B7D60",
  leafDark: "#44634A",
  pebble: "#AEBDAE",
  shadow: "#E7DDCC",
  sparkle: "#D7A44A",
  bubble: "#FFFCF5",
  bubbleLine: "#D4C8B3"
};

export function PebbleCompanion({
  pose = "idle",
  size = 120,
  style,
  decorative = false
}: PebbleCompanionProps) {
  const headTilt = pose === "thinking" ? -5 : pose === "rest" ? 4 : 0;
  const isCheer = pose === "cheer";
  const isRest = pose === "rest";
  const isThinking = pose === "thinking";
  const eyesClosed = isCheer || isRest;

  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "image"}
      accessibilityLabel={decorative ? undefined : `Pebble the capybara, ${pose}`}
      style={[{ width: size, height: size * (150 / 160) }, style]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 160 150">
        <Ellipse cx="80" cy="137" rx="46" ry="7" fill={palette.shadow} opacity={0.85} />

        {isCheer ? (
          <G>
            <Path
              d="M24 42 L27 50 L35 53 L27 56 L24 64 L21 56 L13 53 L21 50 Z"
              fill={palette.sparkle}
            />
            <Path
              d="M137 30 L139 36 L145 38 L139 40 L137 46 L135 40 L129 38 L135 36 Z"
              fill={palette.sparkle}
            />
            <Circle cx="144" cy="66" r="3" fill={palette.sparkle} opacity={0.85} />
            <Circle cx="18" cy="86" r="2.5" fill={palette.sparkle} opacity={0.7} />
          </G>
        ) : null}

        {isThinking ? (
          <G>
            <Circle cx="126" cy="28" r="3" fill={palette.bubble} stroke={palette.bubbleLine} strokeWidth="1.5" />
            <Circle cx="137" cy="18" r="4.5" fill={palette.bubble} stroke={palette.bubbleLine} strokeWidth="1.5" />
            <Circle cx="149" cy="8" r="5.5" fill={palette.bubble} stroke={palette.bubbleLine} strokeWidth="1.5" />
          </G>
        ) : null}

        {isRest ? (
          <G>
            <Path d="M128 30 L140 30 L128 42 L140 42" fill="none" stroke={palette.leafDark} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity={0.65} />
            <Path d="M144 14 L152 14 L144 22 L152 22" fill="none" stroke={palette.leafDark} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity={0.45} />
          </G>
        ) : null}

        <Path
          d="M38 98 C38 76 56 66 80 66 C104 66 122 76 122 98 C122 119 106 131 80 131 C54 131 38 119 38 98 Z"
          fill={palette.fur}
        />
        <Ellipse cx="80" cy="109" rx="25" ry="18" fill={palette.belly} opacity={0.9} />

        {isCheer ? (
          <G>
            <Ellipse cx="38" cy="90" rx="9" ry="14" fill={palette.furDark} transform="rotate(-38 38 90)" />
            <Ellipse cx="122" cy="90" rx="9" ry="14" fill={palette.furDark} transform="rotate(38 122 90)" />
          </G>
        ) : (
          <G>
            <Ellipse cx="49" cy="103" rx="9" ry="13" fill={palette.furDark} transform="rotate(12 49 103)" />
            <Ellipse cx="111" cy="103" rx="9" ry="13" fill={palette.furDark} transform="rotate(-12 111 103)" />
          </G>
        )}

        <Ellipse cx="57" cy="127" rx="14" ry="8" fill={palette.furDark} />
        <Ellipse cx="103" cy="127" rx="14" ry="8" fill={palette.furDark} />
        <Path d="M51 127 L51 131 M57 126 L57 132 M99 126 L99 132 M105 127 L105 131" stroke="#8B6142" strokeWidth="1.4" strokeLinecap="round" opacity={0.7} />

        <Ellipse cx="28" cy="130" rx="9" ry="6" fill={palette.pebble} />
        <Ellipse cx="25" cy="128" rx="3" ry="1.8" fill="#FFFFFF" opacity={0.35} />

        <G transform={`rotate(${headTilt} 80 64)`}>
          <Circle cx="48" cy="35" r="10.5" fill={palette.furDark} />
          <Circle cx="48" cy="36" r="5.5" fill={palette.earInner} />
          <Circle cx="112" cy="35" r="10.5" fill={palette.furDark} />
          <Circle cx="112" cy="36" r="5.5" fill={palette.earInner} />

          <Ellipse cx="80" cy="63" rx="40" ry="34" fill={palette.fur} />
          <Path
            d="M50 48 C58 35 72 31 84 31 C96 31 108 37 114 49"
            fill="none"
            stroke={palette.furLight}
            strokeWidth="5"
            strokeLinecap="round"
            opacity={0.45}
          />

          <Path
            d="M86 33 C88 25 92 19 98 16 C103 22 102 29 97 34 Z"
            fill={palette.leaf}
          />
          <Path d="M96 33 C101 27 109 24 116 25 C113 32 105 37 98 36 Z" fill={palette.leafDark} />
          <Path d="M88 34 C91 27 94 21 98 16" fill="none" stroke={palette.leafDark} strokeWidth="1.5" strokeLinecap="round" />

          <Ellipse cx="80" cy="77" rx="23" ry="16" fill={palette.muzzle} />
          <Ellipse cx="63" cy="68" rx="6.5" ry="4" fill={palette.blush} opacity={isCheer ? 0.72 : 0.5} />
          <Ellipse cx="97" cy="68" rx="6.5" ry="4" fill={palette.blush} opacity={isCheer ? 0.72 : 0.5} />

          {eyesClosed ? (
            <G fill="none" stroke={palette.ink} strokeWidth="3" strokeLinecap="round">
              <Path d="M58 54 C61 50 67 50 70 54" />
              <Path d="M90 54 C93 50 99 50 102 54" />
            </G>
          ) : (
            <G>
              <Circle cx="64" cy={isThinking ? 52 : 54} r="4.3" fill={palette.ink} />
              <Circle cx="96" cy={isThinking ? 52 : 54} r="4.3" fill={palette.ink} />
              <Circle cx={isThinking ? 65.3 : 65.4} cy={isThinking ? 53.5 : 55.4} r="1.4" fill="#FFFFFF" />
              <Circle cx={isThinking ? 97.3 : 97.4} cy={isThinking ? 53.5 : 55.4} r="1.4" fill="#FFFFFF" />
            </G>
          )}

          {isThinking ? (
            <Path d="M58 43 C62 40 68 40 71 42 M90 42 C94 39 100 40 103 43" fill="none" stroke={palette.furDark} strokeWidth="2.2" strokeLinecap="round" />
          ) : null}

          <Ellipse cx="80" cy="71" rx="6.2" ry="4.2" fill={palette.nose} />
          <Ellipse cx="78" cy="69.8" rx="1.8" ry="1" fill="#FFFFFF" opacity={0.25} />

          {isCheer ? (
            <G>
              <Path d="M72 78 C75 89 86 89 89 78 Z" fill={palette.mouth} />
              <Ellipse cx="80.5" cy="84.5" rx="4" ry="2.4" fill="#DE9187" />
            </G>
          ) : isThinking ? (
            <Circle cx="80" cy="82" r="2.6" fill="none" stroke={palette.mouth} strokeWidth="2" />
          ) : (
            <Path
              d={isRest ? "M74 80 C77 83 83 83 86 80" : "M73 79 C76 83 84 83 87 79"}
              fill="none"
              stroke={palette.mouth}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </G>

        {isRest ? (
          <G>
            <Rect x="30" y="112" width="12" height="2" rx="1" fill={palette.leaf} opacity={0.35} />
            <Rect x="126" y="116" width="9" height="2" rx="1" fill={palette.leaf} opacity={0.3} />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}
