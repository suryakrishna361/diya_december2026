import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../providers/auth_provider.dart';
import '../../providers/retailer_session_provider.dart';
import '../../services/cloudinary_upload_service.dart';
import '../../services/user_service.dart';
import '../../widgets/ui/diya_button.dart';
import '../../widgets/ui/diya_card.dart';

class AccountScreen extends ConsumerStatefulWidget {
  const AccountScreen({super.key});

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> {
  File? _pickedImage;
  bool _uploading = false;
  int _progress = 0;
  String? _error;

  Future<void> _pickAndUpload() async {
    setState(() {
      _error = null;
    });

    final picker = ImagePicker();
    final x = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1024,
      imageQuality: 85,
    );
    if (x == null) return;

    final file = File(x.path);

    setState(() {
      _pickedImage = file;
      _uploading = true;
      _progress = 0;
    });

    try {
      final secureUrl = await CloudinaryUploadService().uploadImage(
        file: file,
        onProgress: (p) {
          if (!mounted) return;
          setState(() => _progress = p);
        },
      );

      await UserService().updateAvatarUrl(secureUrl);
      await ref.read(retailerSessionProvider.notifier).sync();

      if (!mounted) return;
      setState(() {
        _uploading = false;
        _pickedImage = null;
        _progress = 0;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile photo updated')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _uploading = false;
        _error = e.toString().replaceFirst('Exception: ', '');
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_error ?? 'Upload failed')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(retailerSessionProvider).valueOrNull;
    final profile = session?.profile ?? const <String, dynamic>{};

    final role = "Retailer";
    final shopName = (profile['shopName'] ?? "N/A").toString();
    final mobile = (profile['phone'] ?? "N/A").toString();
    final city = (profile['city'] ?? "").toString();
    final state = (profile['state'] ?? "").toString();
    final location = [city, state].where((s) => s.trim().isNotEmpty).join(", ");
    final name = shopName != "N/A" ? shopName : "Retailer";
    final avatarUrl = (profile['avatarUrl'] ?? '').toString().trim();

    // ✅ IMPORTANT:
    // Do NOT wrap with RetailerShell here.
    // main.dart already wraps /account with RetailerShell.

    return ListView(
      padding: EdgeInsets.zero,
      children: [
        const SizedBox(height: 10),

        // Avatar
        Center(
          child: Stack(
            alignment: Alignment.bottomRight,
            children: [
              Container(
                width: 96,
                height: 96,
                decoration: BoxDecoration(
                  color: const Color(0xFFE5E5E5),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 4),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x22000000),
                      blurRadius: 18,
                      offset: Offset(0, 10),
                    )
                  ],
                ),
                clipBehavior: Clip.antiAlias,
                child: _pickedImage != null
                    ? Image.file(_pickedImage!, fit: BoxFit.cover)
                    : avatarUrl.isNotEmpty
                        ? Image.network(
                            avatarUrl,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(
                              Icons.person_outline,
                              size: 40,
                              color: Color(0xFFA3A3A3),
                            ),
                          )
                        : const Icon(Icons.person_outline, size: 40, color: Color(0xFFA3A3A3)),
              ),
              GestureDetector(
                onTap: _uploading ? null : _pickAndUpload,
                child: Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: const Color(0xFF171717),
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 3),
                  ),
                  child: _uploading
                      ? const Padding(
                          padding: EdgeInsets.all(8),
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.camera_alt_outlined, size: 16, color: Colors.white),
                ),
              ),
            ],
          ),
        ),

        if (_uploading) ...[
          const SizedBox(height: 10),
          Center(
            child: Text(
              _progress > 0 ? 'Uploading ($_progress%)' : 'Uploading…',
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF737373)),
            ),
          ),
        ],

        if (_error != null && _error!.trim().isNotEmpty) ...[
          const SizedBox(height: 10),
          Center(
            child: Text(
              _error!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFFDC2626)),
            ),
          ),
        ],

        const SizedBox(height: 12),

        Text(
          name,
          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: Color(0xFF171717)),
        ),
        const SizedBox(height: 4),
        Text(
          role,
          style: const TextStyle(color: Color(0xFF737373), fontWeight: FontWeight.w600),
        ),

        const SizedBox(height: 22),

        // Profile details
        DiyaCard(
          child: Column(
            children: [
              _DetailRow(
                icon: Icons.store_mall_directory_outlined,
                title: "SHOP NAME",
                value: shopName,
              ),
              const Divider(height: 22, color: Color(0xFFF5F5F5)),
              _DetailRow(
                icon: Icons.phone_outlined,
                title: "MOBILE",
                value: mobile,
              ),
              const Divider(height: 22, color: Color(0xFFF5F5F5)),
              _DetailRow(
                icon: Icons.location_on_outlined,
                title: "LOCATION",
                value: location.isEmpty ? "N/A" : location,
              ),
            ],
          ),
        ),

        const SizedBox(height: 18),

        // Menu
        Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFF5F5F5)),
            boxShadow: const [
              BoxShadow(color: Color(0x0A000000), blurRadius: 10, offset: Offset(0, 4))
            ],
          ),
          child: Column(
            children: [
              _MenuItem(
                icon: Icons.description_outlined,
                label: "Terms & Conditions",
                onTap: () {},
              ),
              const Divider(height: 1, color: Color(0xFFF5F5F5), indent: 16, endIndent: 16),
              _MenuItem(
                icon: Icons.help_outline,
                label: "Help & Support",
                onTap: () {},
              ),
            ],
          ),
        ),

        const SizedBox(height: 22),

        // Logout
        DiyaButton(
          fullWidth: true,
          variant: DiyaButtonVariant.destructive,
          text: "Logout",
          onPressed: () async {
            await ref.read(authProvider.notifier).logout();
            if (context.mounted) {
              Navigator.pushNamedAndRemoveUntil(context, '/login', (route) => false);
            }
          },
        ),

        const SizedBox(height: 18),

        const Text(
          "Version 1.0.0",
          style: TextStyle(fontSize: 12, color: Color(0xFFA3A3A3), fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 10),
      ],
    );
  }
}

class _DetailRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String value;

  const _DetailRow({
    required this.icon,
    required this.title,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: const BoxDecoration(
            color: Color(0xFFFF7A00),
            shape: BoxShape.circle,
          ),
          child: const Icon(Icons.circle, color: Colors.transparent),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w900,
                  color: Color(0xFFA3A3A3),
                  letterSpacing: 1.2,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF404040),
                ),
              )
            ],
          ),
        ),
        Icon(icon, color: const Color(0xFFFF7A00), size: 22),
      ],
    );
  }
}

class _MenuItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _MenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Icon(icon, size: 20, color: const Color(0xFF737373)),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF404040),
                ),
              ),
            ),
            const Icon(Icons.chevron_right, size: 20, color: Color(0xFFA3A3A3)),
          ],
        ),
      ),
    );
  }
}
