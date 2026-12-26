import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image, SafeAreaView, Alert, Dimensions, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

export default function App() {
  const [cartas, setCartas] = useState([]);
  const [viradas, setViradas] = useState([]);
  const [encontradas, setEncontradas] = useState([]);
  const [movimentos, setMovimentos] = useState(0);
  const [bloqueado, setBloqueado] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [jogoAtivo, setJogoAtivo] = useState(false);
  const [melhorTempo, setMelhorTempo] = useState(null);
  const [melhorMovimentos, setMelhorMovimentos] = useState(null);
  const [vibracaoAtiva, setVibracaoAtiva] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await AsyncStorage.getItem('@recorde_tempo');
        const m = await AsyncStorage.getItem('@recorde_movimentos');
        const v = await AsyncStorage.getItem('@vibracao_ativa');
        if (t !== null) setMelhorTempo(Number(t));
        if (m !== null) setMelhorMovimentos(Number(m));
        if (v !== null) setVibracaoAtiva(v === 'true');
      } catch (e) {}
    })();
  }, []);

  useEffect(() => {
    if (!jogoAtivo) return;
    const intervalo = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(intervalo);
  }, [jogoAtivo]);

  const alternarVibracao = async () => {
    const novo = !vibracaoAtiva;
    setVibracaoAtiva(novo);
    if (novo) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try { await AsyncStorage.setItem('@vibracao_ativa', String(novo)); } catch (e) {}
  };

  const salvarRecordes = async (tempoFinal, movFinais) => {
    let novo = false;
    try {
      if (melhorTempo === null || tempoFinal < melhorTempo) {
        setMelhorTempo(tempoFinal);
        await AsyncStorage.setItem('@recorde_tempo', String(tempoFinal));
        novo = true;
      }
      if (melhorMovimentos === null || movFinais < melhorMovimentos) {
        setMelhorMovimentos(movFinais);
        await AsyncStorage.setItem('@recorde_movimentos', String(movFinais));
        novo = true;
      }
    } catch (e) {}
    return novo;
  };

  const formatarTempo = (s) => {
    const min = Math.floor(s / 60);
    const seg = s % 60;
    return `${min < 10 ? '0' : ''}${min}:${seg < 10 ? '0' : ''}${seg}`;
  };

  const escolherFotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permissão', 'Permita o acesso à galeria.');
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 40,
      quality: 0.5,
    });
    if (res.canceled) return;
    if (res.assets.length < 2) return Alert.alert('Aviso', 'Selecione pelo menos 2 fotos.');

    const pares = [];
    res.assets.forEach((foto, i) => {
      pares.push({ id: `${i}-a`, parId: i, uri: foto.uri });
      pares.push({ id: `${i}-b`, parId: i, uri: foto.uri });
    });
    for (let i = pares.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pares[i], pares[j]] = [pares[j], pares[i]];
    }
    setCartas(pares);
    setViradas([]);
    setEncontradas([]);
    setMovimentos(0);
    setSegundos(0);
    setBloqueado(false);
    setJogoAtivo(true);
  };

  const tocarCarta = (index) => {
    if (bloqueado || viradas.includes(index) || encontradas.includes(cartas[index].parId)) return;
    if (vibracaoAtiva) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const novas = [...viradas, index];
    setViradas(novas);

    if (novas.length === 2) {
      setBloqueado(true);
      const mov = movimentos + 1;
      setMovimentos(mov);
      const [p1, p2] = novas;

      if (cartas[p1].parId === cartas[p2].parId) {
        if (vibracaoAtiva) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const enc = [...encontradas, cartas[p1].parId];
        setEncontradas(enc);
        setViradas([]);
        setBloqueado(false);
        if (enc.length === cartas.length / 2) {
          setJogoAtivo(false);
          setTimeout(async () => {
            const rec = await salvarRecordes(segundos, mov);
            Alert.alert(rec ? 'Novo Recorde!' : 'Parabéns!', `Tempo: ${formatarTempo(segundos)} | Movimentos: ${mov}`);
          }, 300);
        }
      } else {
        if (vibracaoAtiva) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setTimeout(() => { setViradas([]); setBloqueado(false); }, 900);
      }
    }
  };

  const colunas = cartas.length <= 6 ? 2 : cartas.length <= 12 ? 3 : cartas.length <= 24 ? 4 : 5;
  const tamanhoCarta = (width - 36 - colunas * 8) / colunas;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Jogo da Memória</Text>
        <TouchableOpacity style={[styles.vibBtn, !vibracaoAtiva && styles.vibOff]} onPress={alternarVibracao}>
          <Text style={styles.vibText}>{vibracaoAtiva ? '📳 ON' : '📴 OFF'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.recordBox}>
        <Text style={styles.stats}>⏱ {formatarTempo(segundos)}   🎯 {movimentos}   🃏 {encontradas.length}/{cartas.length / 2}</Text>
        <Text style={styles.recordText}>🏆 Recordes: {melhorTempo !== null ? formatarTempo(melhorTempo) : '--:--'} | {melhorMovimentos !== null ? `${melhorMovimentos} mov.` : '--'}</Text>
      </View>

      <TouchableOpacity style={styles.button} onPress={escolherFotos}>
        <Text style={styles.buttonText}>{cartas.length === 0 ? 'Escolher Fotos (até 40)' : 'Trocar Fotos / Novo Jogo'}</Text>
      </TouchableOpacity>

      {cartas.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Selecione de 2 até 40 fotos da galeria para jogar!</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.board}>
          {cartas.map((carta, index) => {
            const virada = viradas.includes(index) || encontradas.includes(carta.parId);
            return (
              <TouchableOpacity key={carta.id} style={[styles.card, { width: tamanhoCarta, height: tamanhoCarta }, virada && styles.cardFlipped]} onPress={() => tocarCarta(index)}>
                {virada ? <Image source={{ uri: carta.uri }} style={styles.cardImage} /> : <Text style={[styles.cardBack, { fontSize: colunas >= 5 ? 20 : 28 }]}>?</Text>}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#181824', paddingTop: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  title: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  vibBtn: { backgroundColor: '#2B2D42', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: '#06D6A0' },
  vibOff: { borderColor: '#666', opacity: 0.7 },
  vibText: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },
  recordBox: { marginHorizontal: 20, marginBottom: 12, padding: 10, backgroundColor: '#232334', borderRadius: 10, alignItems: 'center', gap: 4 },
  stats: { color: '#FFD166', fontSize: 15, fontWeight: 'bold' },
  recordText: { color: '#06D6A0', fontSize: 13, fontWeight: 'bold' },
  button: { backgroundColor: '#06D6A0', marginHorizontal: 20, padding: 15, borderRadius: 12, alignItems: 'center', marginBottom: 15 },
  buttonText: { color: '#181824', fontWeight: 'bold', fontSize: 16 },
  emptyBox: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30 },
  emptyText: { color: '#AAA', fontSize: 16, textAlign: 'center' },
  board: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 14, paddingBottom: 30, gap: 8 },
  card: { backgroundColor: '#2B2D42', borderRadius: 10, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 2, borderColor: '#3D405B' },
  cardFlipped: { borderColor: '#06D6A0' },
  cardImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  cardBack: { color: '#FFD166', fontWeight: 'bold' },
});
