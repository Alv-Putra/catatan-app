import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { RootStackParamList } from '../../App';
import { supabase } from '@/lib/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'Notes'>;

type Note = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  created_at: string;
};

export default function NotesScreen({ navigation }: Props) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const titleInputRef = useRef<TextInput>(null);

  const fetchNotes = useCallback(async (): Promise<Note[] | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }, []);

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    navigation.replace('Login');
  }, [navigation]);

  useEffect(() => {
    let active = true;

    fetchNotes()
      .then((notes) => {
        if (!active) return;
        if (notes !== null) {
          setNotes(notes);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchNotes]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          style={({ pressed }) => pressed && styles.pressed}
          onPress={handleLogout}
          hitSlop={12}>
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      ),
    });
  }, [navigation, handleLogout]);

  const refresh = async () => {
    const notes = await fetchNotes();
    if (notes !== null) {
      setNotes(notes);
      setError(null);
    }
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setEditingId(null);
  };

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      setError('Judul dan isi catatan wajib diisi.');
      return;
    }
    setSaving(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }

    const values = { title: title.trim(), content: content.trim() };
    const { error } = editingId
      ? await supabase.from('notes').update(values).eq('id', editingId)
      : await supabase.from('notes').insert({ ...values, user_id: user.id });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    resetForm();
    refresh();
  };

  const handleSelectNote = (note: Note) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    titleInputRef.current?.focus();
  };

  const handleDelete = (note: Note) => {
    setConfirmDeleteId(note.id);
  };

  const handleDeleteConfirm = async (note: Note) => {
    const { error } = await supabase.from('notes').delete().eq('id', note.id);
    setConfirmDeleteId(null);
    if (error) {
      setError(error.message);
    } else {
      if (editingId === note.id) {
        resetForm();
      }
      refresh();
    }
  };

  const handleDeleteCancel = () => {
    setConfirmDeleteId(null);
  };

  const renderForm = () => (
    <View style={styles.form}>
      <TextInput
        ref={titleInputRef}
        style={styles.input}
        placeholder="Judul"
        placeholderTextColor="#9CA3AF"
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        style={[styles.input, styles.contentInput]}
        placeholder="Isi catatan..."
        placeholderTextColor="#9CA3AF"
        value={content}
        onChangeText={setContent}
        multiline
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.formActions}>
        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            saving && styles.buttonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleSave}
          disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>
              {editingId ? 'Simpan Perubahan' : 'Tambah Catatan'}
            </Text>
          )}
        </Pressable>
        {editingId ? (
          <Pressable
            style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            onPress={resetForm}>
            <Text style={styles.cancelButtonText}>Batal</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const renderItem = ({ item }: { item: Note }) => {
    const confirming = confirmDeleteId === item.id;

    return (
      <View style={styles.noteCard}>
        <Pressable
          style={({ pressed }) => [styles.noteBody, pressed && styles.pressed]}
          onPress={() => handleSelectNote(item)}>
          <Text style={styles.noteTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.noteContent} numberOfLines={2}>
            {item.content}
          </Text>
        </Pressable>
        {confirming ? (
          <View style={styles.confirmActions}>
            <Pressable
              style={({ pressed }) => [styles.confirmButton, styles.confirmButtonDanger, pressed && styles.pressed]}
              onPress={() => handleDeleteConfirm(item)}>
              <Text style={styles.confirmButtonDangerText}>Hapus</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.confirmButton, styles.confirmButtonCancel, pressed && styles.pressed]}
              onPress={handleDeleteCancel}>
              <Text style={styles.confirmButtonCancelText}>Batal</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
            onPress={() => handleDelete(item)}
            hitSlop={8}>
            <Text style={styles.deleteButtonText}>Hapus</Text>
          </Pressable>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerSection}>{renderForm()}</View>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Belum ada catatan. Tambahkan catatan pertama kamu!</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  contentInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  error: {
    color: '#DC2626',
    fontSize: 14,
  },
  formActions: {
    flexDirection: 'row',
    gap: 8,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#208AEF',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelButton: {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#374151',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  noteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  noteBody: {
    flex: 1,
    padding: 14,
    gap: 4,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  noteContent: {
    fontSize: 14,
    color: '#6B7280',
  },
  deleteButton: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: '#DC2626',
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
  },
  confirmButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDanger: {
    backgroundColor: '#DC2626',
  },
  confirmButtonDangerText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  confirmButtonCancel: {
    backgroundColor: '#E5E7EB',
  },
  confirmButtonCancelText: {
    color: '#374151',
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: 15,
    paddingVertical: 24,
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '600',
  },
});
