import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Alert,
  Dimensions,
  ScrollView,
} from 'react-native';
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

  // Estados do Cronômetro, Recordes e Vibração
  const [segundos, setSegundos] = useState(0);
  const [jogoAtivo, setJogoAtivo] = useState(false);
  const [melhorTempo, setMelhorTempo] = useState(null);
  const [melhorMovimentos, setMelhorMovimentos] = useState(null);
  const [vibracaoAtiva, setVibracaoAtiva] = useState(true);

  useEffect(() => {
    carregarPreferencias();
  }, []);

  useEffect(() => {
    let intervalo = null;
    if (jogoAtivo) {
      intervalo = setInterval(() => {
        setSegundos((s) => s + 1);
      }, 1000);
    } else {
      clearInterval(intervalo);
    }
    return () => clearInterval(intervalo);
  }, [jogoAtivo]);

  const carregarPreferencias = async () => {
    try {
      const tempoSalvo = await AsyncStorage.getItem('@recorde_tempo');
      const movSalvo = await AsyncStorage.getItem('@recorde_movimentos');
      const vibSalva = await AsyncStorage.getItem('@vibracao_ativa');
      if (tempoSalvo !== null) setMelhorTempo(Number(tempoSalvo));
      if (movSalvo !== null) setMelhorMovimentos(Number(movSalvo));
      if (vibSalva !== null) setVibracaoAtiva(vibSalva === 'true');
    } catch (e) {}
  };

  // Alternar vibração e salvar escolha
  const alternarVibracao = async () => {
    const novoEstado = !vibracaoAtiva;
    setVibracaoAtiva(novoEstado);
    if (novoEstado) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    try {
      await AsyncStorage.setItem('@vibracao_ativa', String(novoEstado));
    } catch (e) {}
  };

  const salvarRecordes = async (tempoFinal, movFinais) => {
    try {
      let novoRecorde = false;
      if (melhorTempo === null || tempoFinal < melhorTempo) {
        setMelhorTempo(tempoFinal);
        await AsyncStorage.setItem('@recorde_tempo', String(tempoFinal));
        novoRecorde = true;
      }
      if (melhorMovimentos === null || movFinais < melhorMovimentos) {
        setMelhorMovimentos(movFinais);
        await AsyncStorage.setItem('@recorde_movimentos', String(movFinais));
        novoRecorde = true;
      }
      return novoRecorde;
    } catch (e) {
      return false;
    }
  };

  const formatarTempo = (totalSegundos) => {
    const min = Math.floor(totalSegundos / 60);
    const seg = totalSegundos % 60;
    return `${min < 10 ? '0' : ''}${min}:${seg < 10 ? '0' : ''}${seg}`;
  };

  // Selecionar de 2 a 40 fotos da galeria
  const escolherFotos = async () => {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso à galeria para escolher suas fotos.');
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 40,
      quality: 0.5,
    });

    if (resultado.canceled) return;

    const fotosSelecionadas = resultado.assets;
    if (fotosSelecionadas.length < 2) {
      Alert.alert('Poucas fotos', 'Selecione pelo menos 2 fotos para jogar.');
      return;
    }

    iniciarJogo(fotosSelecionadas);
  };

  // Duplicar e embaralhar as cartas
  const iniciarJogo = (fotos) => {
    const pares = [];
    fotos.forEach((foto, index) => {
      pares.push({ id: `${index}-a`, parId: index, uri: foto.uri });
      pares.push({ id: `${index}-b`, parId: index, uri: foto.uri });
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

  // Ao tocar em uma carta
  const tocarCarta = (index) => {
    if (bloqueado || viradas.includes(index) || encontradas.includes(cartas[index].parId)) {
      return;
    }

    // Vibra apenas se a opção estiver ativada
    if (vibracaoAtiva) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const novasViradas = [...viradas, index];
    setViradas(novasViradas);

    if (novasViradas.length === 2) {
      setBloqueado(true);
      const movAtualizados = movimentos + 1;
      setMovimentos(movAtualizados);

      const [primeira, segunda] = novasViradas;
      if (cartas[primeira].parId === cartas[segunda].parId) {
        if (vibracaoAtiva) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        const novosEncontrados = [...encontradas, cartas[primeira].parId];
        setEncontradas(novosEncontrados);
        setViradas([]);
        setBloqueado(false);

        if (novosEncontrados.length === cartas.length / 2) {
          setJogoAtivo(false);
          setTimeout(async () => {
            const bateuRecorde = await salvarRecordes(segundos, movAtualizados);
            Alert.alert(
              bateuRecorde ? 'Novo Recorde!' : 'Parabéns!',
              `Você venceu em ${formatarTempo(segundos)} com ${movAtualizados} movimentos!`
            );
          }, 300);
        }
      } else {
        if (vibracaoAtiva) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        setTimeout(() => {
          setViradas([]);
          setBloqueado(false);
        }, 900);
      }
    }
  };

  const colunas =
    cartas.length <= 6
      ? 2
      : cartas.length <= 12
      ? 3
      : cartas.length <= 24
      ? 4
      : 5;

  const tamanhoCarta = (width - 36 - colunas * 8) / colunas;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Jogo da Memória</Text>
        <TouchableOpacity
          style={[styles.vibButton, !vibracaoAtiva && styles.vibButtonOff]}
          onPress={alternarVibracao}
        >
          <Text style={styles.vibText}>
            {vibracaoAtiva ? '📳 Vibração: ON' : '📴 Vibração: OFF'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Painel de Tempo, Movimentos e Recordes */}
      <View style={styles.recordBox}>
        <View style={styles.statsRow}>
          <Text style={styles.stats}>⏱ {formatarTempo(segundos)}</Text>
          <Text style={styles.stats}>   🎯 {movimentos} mov.</Text>
          {cartas.length > 0 && (
            <Text style={styles.pairsText}>
              {'   '}🃏 {encontradas.length}/{cartas.length / 2}
            </Text>
          )}
        </View>
        <Text style={styles.recordText}>
          🏆 Recordes: {melhorTempo !== null ? formatarTempo(melhorTempo) : '--:--'} |{' '}
          {melhorMovimentos !== null ? `${melhorMovimentos} mov.` : '-- mov.'}
        </Text>
      </View>

      <TouchableOpacity style={styles.button} onPress={escolherFotos}>
        <Text style={styles.buttonText}>
          {cartas.length === 0
            ? 'Escolher Fotos (até 40)'
            : 'Trocar Fotos / Novo Jogo'}
        </Text>
      </TouchableOpacity>

      {cartas.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Toque no botão acima e selecione de 2 até 40 fotos da sua galeria para montar o tabuleiro!
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.board}>
          {cartas.map((carta, index) => {
            const estaVirada =
              viradas.includes(index) || encontradas.includes(carta.parId);

            return (
              <TouchableOpacity
                key={carta.id}
                style={[
                  styles.card,
                  { width: tamanhoCarta, height: tamanhoCarta },
                  estaVirada && styles.cardFlipped,
                ]}
                onPress={() => tocarCarta(index)}
                activeOpacity={0.8}
              >
                {estaVirada ? (
                  <Image source={{ uri: carta.uri }} style={styles.cardImage} />
                ) : (
                  <Text
                    style={[
                      styles.cardBack,
                      { fontSize: colunas >= 5 ? 20 : 28 },
                    ]}
                  >
                    ?
                  </Text>
                )}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 10,
  },
  title: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  vibButton: {
    backgroundColor: '#2B2D42',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#06D6A0',
  },
  vibButtonOff: {
    borderColor: '#666',
    opacity: 0.7,
  },
  vibText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },
  recordBox: {
    marginHorizontal: 20,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#232334',
    borderRadius: 10,
    alignItems: 'center',
    gap: 6,
  },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
