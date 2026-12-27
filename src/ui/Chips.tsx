import { Pressable, Text, View } from 'react-native';
import { styles } from './styles';

interface Props<T extends string> {
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}

export function Chips<T extends string>({ value, options, onChange }: Props<T>) {
  return (
    <View style={styles.chips}>
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityState={{ selected: key === value }}
          style={[styles.chip, key === value && styles.chipOn]}
          onPress={() => onChange(key)}
        >
          <Text style={key === value ? styles.chipTextOn : styles.chipText}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
