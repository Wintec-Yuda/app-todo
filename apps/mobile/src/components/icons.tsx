import Svg, { Circle, Path } from 'react-native-svg';
import type { ReactNode } from 'react';

// Ikon buatan sendiri: kanvas 24x24, garis mengikuti warna teks (docs/ui-ux.md). Bentuknya sama dengan ikon web.
interface IconProps {
  color: string;
  size?: number;
}

function Icon({ color, size = 24, children }: IconProps & { children: ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </Svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <Circle cx="12" cy="12" r="3" />
    </Icon>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.4 16.4 0 0 1-2.9 3.7" />
      <Path d="M6.5 7.3C3.9 9 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.7 0 3.2-.5 4.5-1.2" />
      <Path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <Path d="M3 3l18 18" />
    </Icon>
  );
}

/** Titik tiga vertikal untuk menu Pengaturan. */
export function MoreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <Circle cx="12" cy="5.5" r="1" fill={props.color} />
      <Circle cx="12" cy="12" r="1" fill={props.color} />
      <Circle cx="12" cy="18.5" r="1" fill={props.color} />
    </Icon>
  );
}
