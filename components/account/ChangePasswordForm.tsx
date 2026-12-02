import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { PASSWORD_DONE, changePassword, passwordProblem } from '../../lib/account';
import { MIN_PASSWORD } from '../../lib/auth-rules';
import { TextField } from '../TextField';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { Text } from '../ui/Text';
import { formStyles } from './ProfileForm';

type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'done' } | { kind: 'error'; message: string };

/** «كلمة المرور» in «حسابي» (the website's ChangePasswordForm): the current one, then the new one twice. */
export function ChangePasswordForm() {
  const newRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function submit() {
    if (status.kind === 'busy') return;
    const problem = passwordProblem(current, password, confirm);
    if (problem) return setStatus({ kind: 'error', message: problem });
    setStatus({ kind: 'busy' });
    const error = await changePassword(current, password);
    if (error) return setStatus({ kind: 'error', message: error });
    setCurrent('');
    setPassword('');
    setConfirm('');
    setStatus({ kind: 'done' });
  }

  return (
    <View>
      <TextField
        label="كلمة المرور الحالية"
        ltr
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        value={current}
        onChangeText={setCurrent}
        returnKeyType="next"
        onSubmitEditing={() => newRef.current?.focus()}
      />
      <TextField
        ref={newRef}
        label={`كلمة المرور الجديدة (${MIN_PASSWORD} أحرف على الأقل)`}
        ltr
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={setPassword}
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <TextField
        ref={confirmRef}
        label="اكتبها مرة ثانية"
        ltr
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={confirm}
        onChangeText={setConfirm}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {status.kind === 'error' && <Notice style={formStyles.done}>{status.message}</Notice>}
      {status.kind === 'done' && (
        <Text variant="callout" tone="accent" style={formStyles.done} accessibilityLiveRegion="polite">
          {PASSWORD_DONE}
        </Text>
      )}
      <Button
        title={status.kind === 'busy' ? 'جارٍ الحفظ…' : 'غيّر كلمة المرور'}
        variant="primary"
        block
        onPress={submit}
        disabled={status.kind === 'busy'}
        haptic="success"
      />
    </View>
  );
}
