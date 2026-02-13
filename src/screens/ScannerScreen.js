import React, { useState, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
    Modal, TextInput, Alert, ScrollView, Platform, Image
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import axios from 'axios';
import api from '../lib/api';
import { Colors } from '../lib/colors';

// AI Engine URL (same host as backend, port 5001)
const AI_ENGINE_URL = 'http://192.168.1.77:5001';

// ─── Scanner States ─────────────────────
const STATES = {
    CAMERA: 'camera',
    PROCESSING: 'processing',
    PRODUCT_FOUND: 'product_found',
    NOT_FOUND: 'not_found',
    SELL_SUCCESS: 'sell_success',
};

export default function ScannerScreen() {
    const [permission, requestPermission] = useCameraPermissions();
    const [state, setState] = useState(STATES.CAMERA);
    const [capturedImage, setCapturedImage] = useState(null);
    const [recognizedText, setRecognizedText] = useState('');
    const [product, setProduct] = useState(null);
    const [saleResult, setSaleResult] = useState(null);
    const [manualBarcode, setManualBarcode] = useState('');
    const cameraRef = useRef(null);

    // Sell Modal
    const [sellModalVisible, setSellModalVisible] = useState(false);
    const [sellQuantity, setSellQuantity] = useState('1');
    const [isSelling, setIsSelling] = useState(false);

    // ─── Step 1: Capture Photo ─────────────────
    const handleCapture = async () => {
        if (!cameraRef.current) return;

        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.8,
                base64: false,
            });

            // Resize for faster upload
            const manipulated = await ImageManipulator.manipulateAsync(
                photo.uri,
                [{ resize: { width: 1024 } }],
                { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true }
            );

            setCapturedImage(manipulated.uri);
            setState(STATES.PROCESSING);

            // Send to OCR
            await processOCR(manipulated.base64);
        } catch (error) {
            console.error('Capture error:', error);
            Alert.alert('Error', 'Failed to capture image. Please try again.');
            setState(STATES.CAMERA);
        }
    };

    // ─── Step 2: Send to AI Engine for OCR ─────
    const processOCR = async (base64Image) => {
        try {
            const response = await axios.post(`${AI_ENGINE_URL}/ocr`, {
                image: base64Image,
            }, { timeout: 30000 });

            const detectedText = response.data.text;
            setRecognizedText(detectedText);

            if (!detectedText) {
                setState(STATES.NOT_FOUND);
                return;
            }

            // Look up product by barcode
            await lookupProduct(detectedText);
        } catch (error) {
            console.error('OCR Error:', error);
            setRecognizedText('');
            setState(STATES.NOT_FOUND);
        }
    };

    // ─── Step 3: Look up product by barcode ────
    const lookupProduct = async (barcode) => {
        try {
            const response = await api.get(`/products/barcode/${barcode}`);
            setProduct(response.data);
            setState(STATES.PRODUCT_FOUND);
        } catch (error) {
            console.error('Product lookup error:', error);
            // Pre-fill manual entry with what we found so user can fix it
            if (barcode) setManualBarcode(barcode);
            setState(STATES.NOT_FOUND);
        }
    };

    // ─── Manual barcode entry ──────────────────
    const handleManualLookup = async () => {
        if (!manualBarcode.trim()) return;
        setState(STATES.PROCESSING);
        setRecognizedText(manualBarcode.trim());
        await lookupProduct(manualBarcode.trim());
    };

    // ─── Step 4: Sell Product ──────────────────
    const handleSell = async () => {
        if (!product) return;
        setIsSelling(true);
        try {
            const response = await api.post('/sales', {
                productId: product.id,
                quantity: Number(sellQuantity),
            });
            setSaleResult({
                ...response.data,
                productName: product.name,
                quantity: Number(sellQuantity),
                total: Number(sellQuantity) * product.price,
            });
            setSellModalVisible(false);
            setState(STATES.SELL_SUCCESS);
        } catch (error) {
            Alert.alert(
                'Sale Failed',
                error.response?.data?.message || 'Failed to process sale'
            );
        } finally {
            setIsSelling(false);
        }
    };

    // ─── Reset to Camera ───────────────────────
    const resetScanner = () => {
        setState(STATES.CAMERA);
        setCapturedImage(null);
        setRecognizedText('');
        setProduct(null);
        setSaleResult(null);
        setSellQuantity('1');
        setManualBarcode('');
    };

    // ─── Permission Screen ─────────────────────
    if (!permission) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={Colors.emerald} />
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.permIcon}>📷</Text>
                <Text style={styles.permTitle}>Camera Permission Required</Text>
                <Text style={styles.permDesc}>
                    We need camera access to scan your handwritten barcode labels.
                </Text>
                <TouchableOpacity style={styles.permButton} onPress={requestPermission}>
                    <Text style={styles.permButtonText}>Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // ─── CAMERA STATE ──────────────────────────
    if (state === STATES.CAMERA) {
        return (
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.headerIcon}>📷</Text>
                    <View>
                        <Text style={styles.headerTitle}>Barcode Scanner</Text>
                        <Text style={styles.headerSubtitle}>Point at handwritten barcode label</Text>
                    </View>
                </View>

                {/* Camera */}
                <View style={styles.cameraContainer}>
                    <CameraView
                        ref={cameraRef}
                        style={styles.camera}
                        facing="back"
                    >
                        {/* Scan guide overlay */}
                        <View style={styles.scanOverlay}>
                            <View style={styles.scanFrame}>
                                <View style={[styles.corner, styles.topLeft]} />
                                <View style={[styles.corner, styles.topRight]} />
                                <View style={[styles.corner, styles.bottomLeft]} />
                                <View style={[styles.corner, styles.bottomRight]} />
                            </View>
                            <Text style={styles.scanHint}>
                                Align the handwritten barcode within the frame
                            </Text>
                        </View>
                    </CameraView>
                </View>

                {/* Capture Button */}
                <View style={styles.controlsContainer}>
                    <TouchableOpacity style={styles.captureButton} onPress={handleCapture}>
                        <View style={styles.captureInner}>
                            <Text style={styles.captureText}>📸</Text>
                        </View>
                    </TouchableOpacity>
                    <Text style={styles.captureLabel}>Tap to Scan</Text>
                </View>

                {/* Manual Entry */}
                <View style={styles.manualContainer}>
                    <Text style={styles.manualDivider}>── or enter barcode manually ──</Text>
                    <View style={styles.manualRow}>
                        <TextInput
                            style={styles.manualInput}
                            placeholder="Type barcode..."
                            placeholderTextColor={Colors.textMuted}
                            value={manualBarcode}
                            onChangeText={setManualBarcode}
                            autoCapitalize="none"
                            returnKeyType="search"
                            onSubmitEditing={handleManualLookup}
                        />
                        <TouchableOpacity
                            style={[styles.manualButton, !manualBarcode.trim() && styles.manualButtonDisabled]}
                            onPress={handleManualLookup}
                            disabled={!manualBarcode.trim()}
                        >
                            <Text style={styles.manualButtonText}>Search</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    }

    // ─── PROCESSING STATE ──────────────────────
    if (state === STATES.PROCESSING) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={Colors.violet} />
                <Text style={styles.processingTitle}>🧠 AI Processing...</Text>
                <Text style={styles.processingDesc}>
                    Recognizing handwritten text & looking up product
                </Text>
                {capturedImage && (
                    <Image source={{ uri: capturedImage }} style={styles.previewImage} />
                )}
            </View>
        );
    }

    // ─── PRODUCT FOUND STATE ───────────────────
    if (state === STATES.PRODUCT_FOUND && product) {
        return (
            <ScrollView style={styles.container} contentContainerStyle={styles.resultContent}>
                {/* Success Header */}
                <View style={styles.successHeader}>
                    <Text style={styles.successIcon}>✅</Text>
                    <Text style={styles.successTitle}>Product Found!</Text>
                </View>

                {/* Recognized Text */}
                <View style={styles.recognizedCard}>
                    <Text style={styles.recognizedLabel}>Scanned Barcode</Text>
                    <Text style={styles.recognizedText}>{recognizedText}</Text>
                </View>

                {/* Product Info Card */}
                <View style={styles.productCard}>
                    <View style={styles.productHeader}>
                        <Text style={styles.productEmoji}>📦</Text>
                        <Text style={styles.productName}>{product.name}</Text>
                    </View>

                    <View style={styles.productDetails}>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Barcode</Text>
                            <Text style={styles.detailValue}>{product.barcode}</Text>
                        </View>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Category</Text>
                            <Text style={styles.detailValue}>{product.category}</Text>
                        </View>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Price</Text>
                            <Text style={[styles.detailValue, styles.priceText]}>
                                ₹{Number(product.price).toLocaleString('en-IN')}
                            </Text>
                        </View>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>In Stock</Text>
                            <Text style={[
                                styles.detailValue,
                                product.quantity < 10 ? styles.lowStock : styles.goodStock
                            ]}>
                                {product.quantity} units
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Action Buttons */}
                <TouchableOpacity
                    style={styles.sellButton}
                    onPress={() => {
                        setSellQuantity('1');
                        setSellModalVisible(true);
                    }}
                    disabled={product.quantity === 0}
                >
                    <Text style={styles.sellButtonText}>
                        {product.quantity === 0 ? '⚠️ Out of Stock' : '💰 Sell This Product'}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.scanAgainButton} onPress={resetScanner}>
                    <Text style={styles.scanAgainText}>📷 Scan Another</Text>
                </TouchableOpacity>

                {/* Sell Quantity Modal */}
                <Modal visible={sellModalVisible} transparent animationType="fade">
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>💰 Sell {product.name}</Text>
                            <Text style={styles.modalSubtitle}>
                                Price: ₹{Number(product.price).toLocaleString('en-IN')} per unit
                            </Text>

                            <Text style={styles.qtyLabel}>Quantity</Text>
                            <TextInput
                                style={styles.modalInput}
                                keyboardType="number-pad"
                                value={sellQuantity}
                                onChangeText={setSellQuantity}
                                placeholder="1"
                                autoFocus
                            />

                            <View style={styles.totalRow}>
                                <Text style={styles.totalLabel}>Total Amount</Text>
                                <Text style={styles.totalValue}>
                                    ₹{(Number(sellQuantity) * Number(product.price)).toLocaleString('en-IN')}
                                </Text>
                            </View>

                            <View style={styles.modalActions}>
                                <TouchableOpacity
                                    style={styles.modalCancel}
                                    onPress={() => setSellModalVisible(false)}
                                >
                                    <Text style={styles.modalCancelText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.modalConfirm}
                                    onPress={handleSell}
                                    disabled={isSelling || !Number(sellQuantity)}
                                >
                                    {isSelling ? (
                                        <ActivityIndicator color="#fff" size="small" />
                                    ) : (
                                        <Text style={styles.modalConfirmText}>Confirm Sale</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>
            </ScrollView>
        );
    }

    // ─── NOT FOUND STATE ───────────────────────
    if (state === STATES.NOT_FOUND) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.notFoundIcon}>🔍</Text>
                <Text style={styles.notFoundTitle}>
                    {recognizedText ? 'Product Not Found' : 'No Text Detected'}
                </Text>
                <Text style={styles.notFoundDesc}>
                    {recognizedText
                        ? `No product matches barcode "${recognizedText}". Check the handwriting and try again.`
                        : 'Could not read any text from the image. Make sure the handwriting is clear and try again.'
                    }
                </Text>

                {capturedImage && (
                    <Image source={{ uri: capturedImage }} style={styles.previewImage} />
                )}

                {/* Manual fallback */}
                <View style={[styles.manualContainer, { marginTop: 16, width: '100%', paddingHorizontal: 24 }]}>
                    <Text style={styles.manualDivider}>── try entering manually ──</Text>
                    <View style={styles.manualRow}>
                        <TextInput
                            style={styles.manualInput}
                            placeholder="Type barcode..."
                            placeholderTextColor={Colors.textMuted}
                            value={manualBarcode}
                            onChangeText={setManualBarcode}
                            autoCapitalize="none"
                        />
                        <TouchableOpacity
                            style={[styles.manualButton, !manualBarcode.trim() && styles.manualButtonDisabled]}
                            onPress={handleManualLookup}
                            disabled={!manualBarcode.trim()}
                        >
                            <Text style={styles.manualButtonText}>Search</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <TouchableOpacity style={styles.scanAgainButton} onPress={resetScanner}>
                    <Text style={styles.scanAgainText}>📷 Try Again</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // ─── SELL SUCCESS STATE ────────────────────
    if (state === STATES.SELL_SUCCESS && saleResult) {
        return (
            <View style={styles.centerContainer}>
                <View style={styles.successAnimation}>
                    <Text style={styles.successBigIcon}>🎉</Text>
                </View>
                <Text style={styles.successSaleTitle}>Sale Successful!</Text>

                <View style={styles.saleReceipt}>
                    <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>Product</Text>
                        <Text style={styles.receiptValue}>{saleResult.productName}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>Quantity</Text>
                        <Text style={styles.receiptValue}>{saleResult.quantity} units</Text>
                    </View>
                    <View style={styles.receiptDivider} />
                    <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>Total</Text>
                        <Text style={[styles.receiptValue, styles.receiptTotal]}>
                            ₹{saleResult.total.toLocaleString('en-IN')}
                        </Text>
                    </View>
                    <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>Remaining Stock</Text>
                        <Text style={styles.receiptValue}>{saleResult.remainingStock} units</Text>
                    </View>
                </View>

                <TouchableOpacity style={styles.sellButton} onPress={resetScanner}>
                    <Text style={styles.sellButtonText}>📷 Scan Next Product</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return null;
}

// ─── Styles ────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background },
    centerContainer: {
        flex: 1, backgroundColor: Colors.background,
        justifyContent: 'center', alignItems: 'center', padding: 24,
    },

    // Header
    header: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: Colors.surface, padding: 16,
        borderBottomWidth: 1, borderBottomColor: Colors.border,
    },
    headerIcon: { fontSize: 28 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
    headerSubtitle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },

    // Camera
    cameraContainer: { flex: 1, overflow: 'hidden' },
    camera: { flex: 1 },
    scanOverlay: {
        flex: 1, justifyContent: 'center', alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    scanFrame: {
        width: 260, height: 120, position: 'relative',
    },
    corner: {
        position: 'absolute', width: 30, height: 30,
        borderColor: Colors.emerald, borderWidth: 3,
    },
    topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
    topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
    bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
    bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
    scanHint: {
        color: '#fff', fontSize: 13, marginTop: 16,
        textAlign: 'center', opacity: 0.8,
    },

    // Controls
    controlsContainer: { alignItems: 'center', paddingVertical: 16, backgroundColor: Colors.surface },
    captureButton: {
        width: 72, height: 72, borderRadius: 36,
        backgroundColor: Colors.emerald, justifyContent: 'center', alignItems: 'center',
        shadowColor: Colors.emerald, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
    },
    captureInner: {
        width: 60, height: 60, borderRadius: 30,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
    },
    captureText: { fontSize: 28 },
    captureLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 6, fontWeight: '500' },

    // Manual Entry
    manualContainer: { paddingHorizontal: 16, paddingBottom: 12, backgroundColor: Colors.surface },
    manualDivider: {
        textAlign: 'center', fontSize: 12, color: Colors.textMuted,
        marginBottom: 10, marginTop: 4,
    },
    manualRow: { flexDirection: 'row', gap: 8 },
    manualInput: {
        flex: 1, backgroundColor: Colors.background, borderRadius: 10,
        paddingHorizontal: 14, paddingVertical: 10, fontSize: 15,
        color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border,
    },
    manualButton: {
        backgroundColor: Colors.emerald, borderRadius: 10,
        paddingHorizontal: 18, justifyContent: 'center',
    },
    manualButtonDisabled: { opacity: 0.4 },
    manualButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },

    // Processing
    processingTitle: { fontSize: 20, fontWeight: '700', color: Colors.violet, marginTop: 16 },
    processingDesc: { fontSize: 14, color: Colors.textSecondary, marginTop: 6, textAlign: 'center' },
    previewImage: {
        width: 200, height: 120, borderRadius: 12, marginTop: 20,
        borderWidth: 1, borderColor: Colors.border,
    },

    // Permission
    permIcon: { fontSize: 64, marginBottom: 16 },
    permTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
    permDesc: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
    permButton: { backgroundColor: Colors.emerald, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
    permButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },

    // Success Header
    successHeader: { alignItems: 'center', marginBottom: 20, marginTop: 20 },
    successIcon: { fontSize: 48 },
    successTitle: { fontSize: 24, fontWeight: '700', color: Colors.emerald, marginTop: 8 },

    // Recognized Text Card
    recognizedCard: {
        backgroundColor: Colors.violetLight, borderRadius: 12, padding: 16,
        marginHorizontal: 16, marginBottom: 16, alignItems: 'center',
    },
    recognizedLabel: { fontSize: 12, color: Colors.violet, fontWeight: '600', marginBottom: 4 },
    recognizedText: {
        fontSize: 22, fontWeight: '700', color: Colors.violetDark,
        fontFamily: Platform?.OS === 'ios' ? 'Menlo' : 'monospace',
    },

    // Product Card
    productCard: {
        backgroundColor: Colors.surface, borderRadius: 16, padding: 20,
        marginHorizontal: 16, marginBottom: 16,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
    },
    productHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginBottom: 16, paddingBottom: 14,
        borderBottomWidth: 1, borderBottomColor: Colors.border,
    },
    productEmoji: { fontSize: 28 },
    productName: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
    productDetails: { gap: 12 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    detailLabel: { fontSize: 14, color: Colors.textSecondary },
    detailValue: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
    priceText: { color: Colors.emerald, fontSize: 18 },
    lowStock: { color: Colors.danger },
    goodStock: { color: Colors.emerald },
    resultContent: { paddingBottom: 30 },

    // Buttons
    sellButton: {
        backgroundColor: Colors.emerald, borderRadius: 14, padding: 16,
        marginHorizontal: 16, marginBottom: 10, alignItems: 'center',
        shadowColor: Colors.emerald, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
    },
    sellButtonText: { color: '#fff', fontWeight: '700', fontSize: 17 },
    scanAgainButton: {
        borderWidth: 1.5, borderColor: Colors.border, borderRadius: 14,
        padding: 14, marginHorizontal: 16, marginBottom: 10, alignItems: 'center',
    },
    scanAgainText: { color: Colors.textSecondary, fontWeight: '600', fontSize: 15 },

    // Not Found
    notFoundIcon: { fontSize: 64, marginBottom: 16 },
    notFoundTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
    notFoundDesc: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 16 },

    // Sale Success
    successAnimation: { marginBottom: 12 },
    successBigIcon: { fontSize: 80 },
    successSaleTitle: { fontSize: 26, fontWeight: '700', color: Colors.emerald, marginBottom: 24 },
    saleReceipt: {
        backgroundColor: Colors.surface, borderRadius: 16, padding: 20,
        width: '100%', marginBottom: 24,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
    },
    receiptRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    receiptLabel: { fontSize: 14, color: Colors.textSecondary },
    receiptValue: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
    receiptDivider: { height: 1, backgroundColor: Colors.border, marginVertical: 8 },
    receiptTotal: { fontSize: 20, color: Colors.emerald },

    // Modal
    modalOverlay: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center', alignItems: 'center', padding: 20,
    },
    modalContent: {
        backgroundColor: Colors.surface, borderRadius: 16, padding: 24,
        width: '100%', maxWidth: 400,
    },
    modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
    modalSubtitle: { fontSize: 14, color: Colors.textSecondary, marginBottom: 20 },
    qtyLabel: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary, marginBottom: 6 },
    modalInput: {
        borderWidth: 1, borderColor: Colors.border, borderRadius: 10,
        padding: 14, fontSize: 20, fontWeight: '700', color: Colors.textPrimary,
        textAlign: 'center', marginBottom: 16,
    },
    totalRow: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: Colors.emeraldLight, borderRadius: 10, padding: 14, marginBottom: 20,
    },
    totalLabel: { fontSize: 14, color: Colors.emeraldDark, fontWeight: '500' },
    totalValue: { fontSize: 22, fontWeight: '700', color: Colors.emerald },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
    modalCancel: {
        paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10,
        borderWidth: 1, borderColor: Colors.border,
    },
    modalCancelText: { color: Colors.textSecondary, fontWeight: '500' },
    modalConfirm: {
        backgroundColor: Colors.emerald, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10,
    },
    modalConfirmText: { color: '#fff', fontWeight: '700' },
});
