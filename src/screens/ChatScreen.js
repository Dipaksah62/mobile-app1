import React, { useState, useRef } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    FlatList, KeyboardAvoidingView, Platform, ActivityIndicator
} from 'react-native';
import api from '../lib/api';
import { Colors } from '../lib/colors';

export default function ChatScreen() {
    const [messages, setMessages] = useState([
        { id: '1', role: 'ai', text: '🧠 Hello! I am your Smart Logistics AI Assistant. Ask me anything about your inventory, sales, or forecasts!' }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const flatListRef = useRef(null);

    const handleSend = async () => {
        if (!input.trim() || loading) return;
        const userMessage = input.trim();
        setInput('');

        // Add user message
        const userMsg = { id: Date.now().toString(), role: 'user', text: userMessage };
        setMessages(prev => [...prev, userMsg]);

        setLoading(true);
        try {
            const res = await api.post('/ai/chat', { text: userMessage });
            const aiResponse = res.data.message || res.data.answer || 'I received your message.';
            const aiMsg = { id: (Date.now() + 1).toString(), role: 'ai', text: aiResponse };
            setMessages(prev => [...prev, aiMsg]);
        } catch (err) {
            console.error('AI Chat Error:', err);
            const errorMsg = {
                id: (Date.now() + 1).toString(),
                role: 'ai',
                text: '⚠️ Connection lost to the Brain Engine. Is the Python AI running?'
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setLoading(false);
        }
    };

    const renderMessage = ({ item }) => {
        const isAI = item.role === 'ai';
        return (
            <View style={[styles.messageContainer, isAI ? styles.aiMessage : styles.userMessage]}>
                {isAI && <Text style={styles.aiAvatar}>🧠</Text>}
                <View style={[styles.messageBubble, isAI ? styles.aiBubble : styles.userBubble]}>
                    <Text style={[styles.messageText, isAI ? styles.aiText : styles.userText]}>
                        {item.text}
                    </Text>
                </View>
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={90}
        >
            <View style={styles.header}>
                <Text style={styles.headerIcon}>🧠</Text>
                <View>
                    <Text style={styles.headerTitle}>AI Command Center</Text>
                    <View style={styles.statusRow}>
                        <View style={styles.statusDot} />
                        <Text style={styles.statusText}>Neural Engine Active</Text>
                    </View>
                </View>
            </View>

            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessage}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.messageList}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            />

            {loading && (
                <View style={styles.typingIndicator}>
                    <ActivityIndicator size="small" color={Colors.violet} />
                    <Text style={styles.typingText}>AI is thinking...</Text>
                </View>
            )}

            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.textInput}
                    placeholder="Ask me anything..."
                    placeholderTextColor={Colors.textMuted}
                    value={input}
                    onChangeText={setInput}
                    onSubmitEditing={handleSend}
                    returnKeyType="send"
                    editable={!loading}
                />
                <TouchableOpacity
                    style={[styles.sendButton, (!input.trim() || loading) && styles.sendButtonDisabled]}
                    onPress={handleSend}
                    disabled={!input.trim() || loading}
                >
                    <Text style={styles.sendButtonText}>➤</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    header: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: Colors.surface, padding: 16,
        borderBottomWidth: 1, borderBottomColor: Colors.border,
    },
    headerIcon: { fontSize: 28 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
    statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.emerald, marginRight: 6 },
    statusText: { fontSize: 12, color: Colors.textSecondary },
    messageList: { padding: 16, paddingBottom: 8 },
    messageContainer: { flexDirection: 'row', marginBottom: 12, alignItems: 'flex-end' },
    aiMessage: { justifyContent: 'flex-start' },
    userMessage: { justifyContent: 'flex-end' },
    aiAvatar: { fontSize: 20, marginRight: 8, marginBottom: 4 },
    messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 16 },
    aiBubble: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, borderBottomLeftRadius: 4 },
    userBubble: { backgroundColor: Colors.emerald, borderBottomRightRadius: 4 },
    messageText: { fontSize: 14, lineHeight: 20 },
    aiText: { color: Colors.textPrimary },
    userText: { color: '#fff' },
    typingIndicator: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 16, paddingVertical: 8,
    },
    typingText: { fontSize: 13, color: Colors.violet, fontStyle: 'italic' },
    inputContainer: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        padding: 12, backgroundColor: Colors.surface,
        borderTopWidth: 1, borderTopColor: Colors.border,
    },
    textInput: {
        flex: 1, backgroundColor: Colors.background, borderRadius: 24,
        paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: Colors.textPrimary,
        borderWidth: 1, borderColor: Colors.border,
    },
    sendButton: {
        backgroundColor: Colors.emerald, width: 44, height: 44,
        borderRadius: 22, justifyContent: 'center', alignItems: 'center',
    },
    sendButtonDisabled: { opacity: 0.4 },
    sendButtonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
