import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
    ActivityIndicator, Modal, Alert, RefreshControl, Platform
} from 'react-native';
import api from '../lib/api';
import { Colors } from '../lib/colors';

export default function InventoryScreen() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Sell Dialog State
    const [sellModalVisible, setSellModalVisible] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [sellQuantity, setSellQuantity] = useState('1');
    const [isSelling, setIsSelling] = useState(false);

    // Add Product State
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [newProduct, setNewProduct] = useState({
        barcode: '', name: '', price: '', cost: '', quantity: '', category: ''
    });
    const [isAdding, setIsAdding] = useState(false);

    const fetchProducts = async () => {
        try {
            const res = await api.get('/products');
            setProducts(res.data);
        } catch (error) {
            console.error('Failed to fetch products', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => { fetchProducts(); }, []);

    const onRefresh = () => { setRefreshing(true); fetchProducts(); };

    const openSellModal = (product) => {
        setSelectedProduct(product);
        setSellQuantity('1');
        setSellModalVisible(true);
    };

    const handleSell = async () => {
        if (!selectedProduct) return;
        setIsSelling(true);
        try {
            await api.post('/sales', {
                productId: selectedProduct.id,
                quantity: Number(sellQuantity)
            });
            setProducts(products.map(p =>
                p.id === selectedProduct.id
                    ? { ...p, quantity: p.quantity - Number(sellQuantity) }
                    : p
            ));
            setSellModalVisible(false);
        } catch (error) {
            Alert.alert('Sale Failed', error.response?.data?.message || 'Failed to process sale');
        } finally {
            setIsSelling(false);
        }
    };

    const handleAddProduct = async () => {
        setIsAdding(true);
        try {
            const payload = {
                barcode: newProduct.barcode,
                name: newProduct.name,
                price: Number(newProduct.price),
                cost: Number(newProduct.cost),
                quantity: Number(newProduct.quantity),
                category: newProduct.category,
            };
            const res = await api.post('/products', payload);
            setProducts([...products, res.data]);
            setAddModalVisible(false);
            setNewProduct({ barcode: '', name: '', price: '', cost: '', quantity: '', category: '' });
        } catch (error) {
            Alert.alert('Failed', error.response?.data?.message || 'Could not add product');
        } finally {
            setIsAdding(false);
        }
    };

    const getStatus = (stock) => {
        if (stock === 0) return { label: 'Out of Stock', bg: '#f3f4f6', text: '#6b7280' };
        if (stock < 10) return { label: 'Low Stock', bg: '#fef2f2', text: '#dc2626' };
        return { label: 'In Stock', bg: Colors.emeraldLight, text: Colors.emerald };
    };

    const filteredData = products.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.barcode && item.barcode.includes(searchTerm))
    );

    const renderItem = ({ item }) => {
        const status = getStatus(item.quantity);
        return (
            <View style={styles.productCard}>
                <View style={styles.productRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.productName}>{item.name}</Text>
                        <Text style={styles.productBarcode}>{item.barcode}</Text>
                        <Text style={styles.productCategory}>{item.category}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.productPrice}>${item.price}</Text>
                        <Text style={styles.productStock}>Stock: {item.quantity}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                            <Text style={[styles.statusText, { color: status.text }]}>{status.label}</Text>
                        </View>
                    </View>
                </View>
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={styles.sellButton}
                        onPress={() => openSellModal(item)}
                        disabled={item.quantity === 0}
                    >
                        <Text style={styles.sellButtonText}>💰 Quick Sell</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    if (loading) {
        return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={Colors.emerald} /></View>;
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.headerRow}>
                <View>
                    <Text style={styles.pageTitle}>Inventory</Text>
                    <Text style={styles.pageSubtitle}>Manage your products and stock levels.</Text>
                </View>
                <TouchableOpacity style={styles.addButton} onPress={() => setAddModalVisible(true)}>
                    <Text style={styles.addButtonText}>+ Add</Text>
                </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search products..."
                    placeholderTextColor={Colors.textMuted}
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                />
            </View>

            {/* Product List */}
            <FlatList
                data={filteredData}
                renderItem={renderItem}
                keyExtractor={item => item.id}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.emerald]} />}
                contentContainerStyle={{ paddingBottom: 20 }}
                ListEmptyComponent={
                    <Text style={styles.emptyText}>No products found.</Text>
                }
            />

            {/* Sell Modal */}
            <Modal visible={sellModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Quick Sell</Text>
                        <Text style={styles.modalSubtitle}>
                            How many units of <Text style={{ fontWeight: '700' }}>{selectedProduct?.name}</Text> were sold?
                        </Text>
                        <TextInput
                            style={styles.modalInput}
                            keyboardType="number-pad"
                            value={sellQuantity}
                            onChangeText={setSellQuantity}
                            placeholder="1"
                        />
                        <Text style={styles.modalTotal}>
                            Total: <Text style={{ fontWeight: '700', color: Colors.emerald }}>
                                ${(Number(sellQuantity) * (selectedProduct?.price || 0)).toFixed(2)}
                            </Text>
                        </Text>
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancel} onPress={() => setSellModalVisible(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirm} onPress={handleSell} disabled={isSelling}>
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

            {/* Add Product Modal */}
            <Modal visible={addModalVisible} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { maxHeight: '80%' }]}>
                        <Text style={styles.modalTitle}>Add New Product</Text>
                        {['barcode', 'name', 'price', 'cost', 'quantity', 'category'].map((field) => (
                            <View key={field} style={{ marginBottom: 10 }}>
                                <Text style={styles.addLabel}>{field.charAt(0).toUpperCase() + field.slice(1)}</Text>
                                <TextInput
                                    style={styles.modalInput}
                                    placeholder={field}
                                    placeholderTextColor={Colors.textMuted}
                                    value={newProduct[field]}
                                    onChangeText={(v) => setNewProduct({ ...newProduct, [field]: v })}
                                    keyboardType={['price', 'cost', 'quantity'].includes(field) ? 'numeric' : 'default'}
                                />
                            </View>
                        ))}
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancel} onPress={() => setAddModalVisible(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirm} onPress={handleAddProduct} disabled={isAdding}>
                                {isAdding ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalConfirmText}>Save Product</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background, padding: 16 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 8 },
    pageTitle: { fontSize: 26, fontWeight: '700', color: Colors.textPrimary },
    pageSubtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
    addButton: { backgroundColor: Colors.emerald, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
    addButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
    searchContainer: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
        borderRadius: 10, paddingHorizontal: 12, marginBottom: 12,
        borderWidth: 1, borderColor: Colors.border,
    },
    searchIcon: { fontSize: 16, marginRight: 8 },
    searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: Colors.textPrimary },
    productCard: {
        backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 10,
        shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    productRow: { flexDirection: 'row', justifyContent: 'space-between' },
    productName: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
    productBarcode: { fontSize: 12, color: Colors.textMuted, fontFamily: Platform?.OS === 'ios' ? 'Menlo' : 'monospace', marginTop: 2 },
    productCategory: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
    productPrice: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
    productStock: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, marginTop: 4 },
    statusText: { fontSize: 11, fontWeight: '600' },
    actionRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 10 },
    sellButton: {
        backgroundColor: Colors.emeraldLight, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8,
    },
    sellButtonText: { color: Colors.emerald, fontWeight: '600', fontSize: 13 },
    emptyText: { textAlign: 'center', color: Colors.textMuted, marginTop: 40, fontSize: 16 },
    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: Colors.surface, borderRadius: 16, padding: 24, width: '100%', maxWidth: 400 },
    modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
    modalSubtitle: { fontSize: 14, color: Colors.textSecondary, marginBottom: 16 },
    modalInput: {
        borderWidth: 1, borderColor: Colors.border, borderRadius: 8, padding: 12,
        fontSize: 16, color: Colors.textPrimary, marginBottom: 8,
    },
    modalTotal: { fontSize: 14, color: Colors.textSecondary, textAlign: 'right', marginBottom: 16 },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
    modalCancel: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: Colors.border },
    modalCancelText: { color: Colors.textSecondary, fontWeight: '500' },
    modalConfirm: { backgroundColor: Colors.emerald, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
    modalConfirmText: { color: '#fff', fontWeight: '600' },
    addLabel: { fontSize: 13, fontWeight: '500', color: Colors.textPrimary, marginBottom: 4 },
});
