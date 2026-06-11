import 'package:flutter/material.dart';
import 'player_screen.dart';
import '../constants/stream_constants.dart';
import '../widgets/channel_card.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text("Olá, Explorador!", style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
                      Text("O que vamos assistir hoje?", style: TextStyle(color: Colors.white60)),
                    ],
                  ),
                  CircleAvatar(backgroundColor: Colors.orange, child: Icon(Icons.person, color: Colors.white)),
                ],
              ),
              const SizedBox(height: 32),
              
              const Text("CANAIS RECOMENDADOS", style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
              const SizedBox(height: 16),
              
              // LIVE CHANNEL CARD
              ChannelCard(
                title: "Live: Brasil vs Argentina",
                subtitle: "Esportes • Latência Zero",
                icon: Icons.sports_soccer,
                color: Colors.green,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => 
                  const PlayerScreen(url: StreamConstants.liveDemo, type: 'live'))),
              ),
              
              const SizedBox(height: 12),
              
              // VOD CHANNEL CARD
              ChannelCard(
                title: "VOD: Interstellar",
                subtitle: "Ficção • Dublagem IA Pronta",
                icon: Icons.movie,
                color: Colors.blue,
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => 
                  const PlayerScreen(url: StreamConstants.vodDemo, type: 'vod'))),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
