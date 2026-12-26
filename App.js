import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Alert,
  Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

const { width } = Dimensions.get('window');

export default function App() {
  const [cartas, setCartas] = useState([]);
  const [viradas, setViradas] = useState([]);
  const [encontradas, setEncontradas] = useState([]);
  const [movimentos, setMovimentos] = useState(0);
  const [bloqueado, setBloqueado] = useState(false);

  const escolherFotos = async () => {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso à galeria para escolher suas fotos.');
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 8,
      quality: 0.7,
    });

    if (resultado.canceled) return;

    const fotosSelecionadas = resultado.assets;
    if (fotosSelecionadas.length < 2) {
      Alert.alert('Poucas fotos', 'Selecione pelo menos 2 fotos para jogar.');
      return;
    }

    iniciarJogo(fotosSelecionadas);
  };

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
    setBloqueado(false);
  };

  const tocarCarta = (index) => {
    if (bloqueado || viradas.includes(index) || encontradas.includes(cartas[index].parId)) {
      return;
    }

    const novasViradas = [...viradas, index];
    setViradas(novasViradas);

    if (novasViradas.length === 2) {
      setBloqueado(true);
      setMovimentos((m) => m + 1);

      const [primeira, segunda] = novasViradas;
      if (cartas[primeira].parId === cartas[segunda].parId) {
        const novosEncontrados = [...encontradas, cartas[primeira].parId];
        setEncontradas(novosEncontrados);
        setViradas([]);
        setBloqueado(false);

        if (novosEncontrados.length === cartas.length / 2) {
          setTimeout(() => {
            Alert.alert('Parabéns!', `Você venceu em ${movimentos + 1} movimentos!`);
          }, 300);
        }
      } else {
        setTimeout(() => {
          setViradas([]);
          setBloqueado(false);
        }, 900);
      }
    }
  };

  const colunas = cartas.length <= 6 ? 2 : cartas.length <= 12 ? 3 : 4;
  const tamanhoCarta = (width - 40 - colunas * 10) / colunas;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Jogo da Memória</Text>
        <Text style={styles.stats}>Movimentos: {movimentos}</Text>
      </View>

      <TouchableOpacity style={styles.button} onPress={escolherFotos}>
        <Text style={styles.buttonText}>
          {cartas.length === 0 ? 'Escolher Fotos da Galeria' : 'Trocar Fotos / Novo Jogo'}
        </Text>
      </TouchableOpacity>

      {cartas.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Toque no botão acima e selecione de 2 a 8 fotos da sua galeria para montar o tabuleiro!
          </Text>
        </View>
      ) : (
        <View style={styles.board}>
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
                  <Text style={styles.cardBack}>?</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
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
    paddingVertical: 15,
  },
  title: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  stats: { color: '#FFD166', fontSize: 16, fontWeight: 'bold' },
  button: {
    backgroundColor: '#06D6A0',
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
  },
  buttonText: { color: '#181824', fontWeight: 'bold', fontSize: 16 },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  emptyText: { color: '#AAA', fontSize: 16, textAlign: 'center', lineHeight: 24 },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: 15,
    gap: 10,
  },
  card: {
    backgroundColor: '#2B2D42',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#3D405B',
  },
  cardFlipped: {
    borderColor: '#06D6A0',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardBack: {
    color: '#FFD166',
    fontSize: 28,
    fontWeight: 'bold',
  },
});
