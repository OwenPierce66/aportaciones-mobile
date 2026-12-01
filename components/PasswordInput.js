/**
 * components/PasswordInput.js
 *
 * Campo de contraseña con un ojo a la derecha para mostrarla u ocultarla.
 * Recibe las mismas props que TextInput (y su ref); el estilo del campo se pasa en `style`.
 */
import React, { forwardRef, useState } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const PasswordInput = forwardRef(({ style, ...props }, ref) => {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.wrapper}>
      <TextInput
        ref={ref}
        // Al mostrarla, que el teclado no ponga mayúscula ni corrija la contraseña.
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        style={[style, styles.input]}
        secureTextEntry={!visible}
      />
      <TouchableOpacity
        style={styles.toggle}
        onPress={() => setVisible((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color="#868e96" />
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { position: 'relative' },
  input: { paddingRight: 48 },
  // Mismo alto que los campos de las pantallas de acceso (50), centrado sobre el campo.
  toggle: {
    position: 'absolute', right: 4, top: 0, height: 50, width: 42,
    alignItems: 'center', justifyContent: 'center',
  },
});

export default PasswordInput;
