/**
 * 轻量国际化：10 种语言，零依赖。
 * 词典按“一行一种语言”组织，新增语言只需追加一列。
 */

export const LANGUAGES = [
  { code: 'zh', label: '简体中文', native: '简体中文' },
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ja', label: '日本語', native: '日本語' },
  { code: 'ko', label: '한국어', native: '한국어' },
  { code: 'fr', label: 'Français', native: 'Français' },
  { code: 'de', label: 'Deutsch', native: 'Deutsch' },
  { code: 'es', label: 'Español', native: 'Español' },
  { code: 'ru', label: 'Русский', native: 'Русский' },
  { code: 'pt', label: 'Português', native: 'Português' },
  { code: 'ar', label: 'العربية', native: 'العربية' },
];

const CODES = LANGUAGES.map((item) => item.code);
const RTL = new Set(['ar']);

/* 顺序：zh en ja ko fr de es ru pt ar */
const ROWS = {
  appName: ['Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat'],
  cancel: ['取消', 'Cancel', 'キャンセル', '취소', 'Annuler', 'Abbrechen', 'Cancelar', 'Отмена', 'Cancelar', 'إلغاء'],
  save: ['保存', 'Save', '保存', '저장', 'Enregistrer', 'Speichern', 'Guardar', 'Сохранить', 'Salvar', 'حفظ'],
  saved: ['已保存', 'Saved', '保存しました', '저장됨', 'Enregistré', 'Gespeichert', 'Guardado', 'Сохранено', 'Salvo', 'تم الحفظ'],
  close: ['关闭', 'Close', '閉じる', '닫기', 'Fermer', 'Schließen', 'Cerrar', 'Закрыть', 'Fechar', 'إغلاق'],
  delete: ['删除', 'Delete', '削除', '삭제', 'Supprimer', 'Löschen', 'Eliminar', 'Удалить', 'Excluir', 'حذف'],
  confirm: ['确定', 'Confirm', '確認', '확인', 'Confirmer', 'Bestätigen', 'Confirmar', 'Подтвердить', 'Confirmar', 'تأكيد'],
  retry: ['重试', 'Retry', '再試行', '다시 시도', 'Réessayer', 'Erneut', 'Reintentar', 'Повторить', 'Tentar novamente', 'إعادة المحاولة'],
  loading: ['加载中…', 'Loading…', '読み込み中…', '불러오는 중…', 'Chargement…', 'Lädt…', 'Cargando…', 'Загрузка…', 'Carregando…', 'جارٍ التحميل…'],
  me: ['我', 'Me', '自分', '나', 'Moi', 'Ich', 'Yo', 'Я', 'Eu', 'أنا'],
  user: ['用户', 'User', 'ユーザー', '사용자', 'Utilisateur', 'Benutzer', 'Usuario', 'Пользователь', 'Usuário', 'مستخدم'],
  follow: ['关注', 'Follow', 'フォロー', '팔로우', 'Suivre', 'Folgen', 'Seguir', 'Подписаться', 'Seguir', 'متابعة'],
  following: ['已关注', 'Following', 'フォロー中', '팔로잉', 'Suivi', 'Gefolgt', 'Siguiendo', 'Вы подписаны', 'Seguindo', 'متابَع'],
  unfollow: ['取消关注', 'Unfollow', 'フォロー解除', '언팔로우', 'Ne plus suivre', 'Entfolgen', 'Dejar de seguir', 'Отписаться', 'Deixar de seguir', 'إلغاء المتابعة'],
  send: ['发送', 'Send', '送信', '보내기', 'Envoyer', 'Senden', 'Enviar', 'Отправить', 'Enviar', 'إرسال'],
  reply: ['回复', 'Reply', '返信', '답글', 'Répondre', 'Antworten', 'Responder', 'Ответить', 'Responder', 'رد'],
  publish: ['发布', 'Post', '投稿', '게시', 'Publier', 'Posten', 'Publicar', 'Опубликовать', 'Publicar', 'نشر'],
  uploading: ['上传中', 'Uploading', 'アップロード中', '업로드 중', 'Envoi…', 'Hochladen', 'Subiendo', 'Загрузка', 'Enviando', 'جارٍ الرفع'],
  uploadFailed: ['上传失败', 'Upload failed', 'アップロード失敗', '업로드 실패', 'Échec de l’envoi', 'Hochladen fehlgeschlagen', 'Error al subir', 'Ошибка загрузки', 'Falha no envio', 'فشل الرفع'],
  search: ['搜索', 'Search', '検索', '검색', 'Rechercher', 'Suchen', 'Buscar', 'Поиск', 'Pesquisar', 'بحث'],
  searchPlaceholder: ['搜索帖子、用户或 @名称', 'Search posts, people or @names', '投稿・ユーザー・@名前を検索', '게시물, 사용자, @이름 검색', 'Rechercher posts, personnes ou @noms', 'Posts, Personen oder @Namen suchen', 'Buscar publicaciones, personas o @nombres', 'Поиск постов, людей или @имён', 'Pesquisar posts, pessoas ou @nomes', 'ابحث عن منشورات أو أشخاص أو @أسماء'],
  noResultTitle: ['没有在 Meier 时刻中找到相关内容', 'Nothing found in Meier Time', 'Meier タイムで関連する内容が見つかりません', 'Meier 타임에서 관련 내용을 찾지 못했습니다', 'Aucun résultat dans Meier Time', 'Nichts in Meier Time gefunden', 'No se encontró nada en Meier Time', 'В Meier Time ничего не найдено', 'Nada encontrado no Meier Time', 'لم يتم العثور على شيء في Meier Time'],
  noResultSub: ['换个关键词试试', 'Try another keyword', '別のキーワードを試してください', '다른 검색어를 시도해 보세요', 'Essayez un autre mot-clé', 'Versuchen Sie ein anderes Stichwort', 'Prueba con otra palabra', 'Попробуйте другое слово', 'Tente outra palavra-chave', 'جرّب كلمة أخرى'],
  searchHint: ['搜索帖子、评论和用户', 'Search posts, comments and people', '投稿・コメント・ユーザーを検索', '게시물, 댓글, 사용자 검색', 'Rechercher posts, commentaires et personnes', 'Posts, Kommentare und Personen suchen', 'Buscar publicaciones, comentarios y personas', 'Поиск постов, комментариев и людей', 'Pesquisar posts, comentários e pessoas', 'ابحث عن منشورات وتعليقات وأشخاص'],
  searchLoading: ['搜索中…', 'Searching…', '検索中…', '검색 중…', 'Recherche…', 'Suche…', 'Buscando…', 'Поиск…', 'Pesquisando…', 'جارٍ البحث…'],
  language: ['语言', 'Language', '言語', '언어', 'Langue', 'Sprache', 'Idioma', 'Язык', 'Idioma', 'اللغة'],
  languageChanged: ['语言已切换', 'Language changed', '言語を切り替えました', '언어가 변경되었습니다', 'Langue modifiée', 'Sprache geändert', 'Idioma cambiado', 'Язык изменён', 'Idioma alterado', 'تم تغيير اللغة'],
  settings: ['设置', 'Settings', '設定', '설정', 'Paramètres', 'Einstellungen', 'Ajustes', 'Настройки', 'Configurações', 'الإعدادات'],
  account: ['账号', 'Account', 'アカウント', '계정', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب'],
  notifications: ['通知', 'Notifications', '通知', '알림', 'Notifications', 'Mitteilungen', 'Notificaciones', 'Уведомления', 'Notificações', 'الإشعارات'],
  enabled: ['已开启', 'On', 'オン', '켜짐', 'Activé', 'An', 'Activado', 'Вкл.', 'Ativado', 'مفعّل'],
  disabled: ['已关闭', 'Off', 'オフ', '꺼짐', 'Désactivé', 'Aus', 'Desactivado', 'Выкл.', 'Desativado', 'معطّل'],
  notEnabled: ['未开启', 'Not enabled', '未設定', '꺼짐', 'Non activé', 'Nicht aktiviert', 'No activado', 'Не включено', 'Não ativado', 'غير مفعّل'],
  unsupported: ['不支持', 'Unsupported', '未対応', '지원 안 됨', 'Non pris en charge', 'Nicht unterstützt', 'No compatible', 'Не поддерживается', 'Não suportado', 'غير مدعوم'],
  logout: ['退出登录', 'Log out', 'ログアウト', '로그아웃', 'Se déconnecter', 'Abmelden', 'Cerrar sesión', 'Выйти', 'Sair', 'تسجيل الخروج'],
  menu: ['菜单', 'Menu', 'メニュー', '메뉴', 'Menu', 'Menü', 'Menú', 'Меню', 'Menu', 'القائمة'],
  back: ['返回', 'Back', '戻る', '뒤로', 'Retour', 'Zurück', 'Volver', 'Назад', 'Voltar', 'رجوع'],
  more: ['更多', 'More', 'その他', '더 보기', 'Plus', 'Mehr', 'Más', 'Ещё', 'Mais', 'المزيد'],
  share: ['分享', 'Share', '共有', '공유', 'Partager', 'Teilen', 'Compartir', 'Поделиться', 'Compartilhar', 'مشاركة'],
  copyLink: ['复制链接', 'Copy link', 'リンクをコピー', '링크 복사', 'Copier le lien', 'Link kopieren', 'Copiar enlace', 'Копировать ссылку', 'Copiar link', 'نسخ الرابط'],
  linkCopied: ['链接已复制', 'Link copied', 'リンクをコピーしました', '링크가 복사되었습니다', 'Lien copié', 'Link kopiert', 'Enlace copiado', 'Ссылка скопирована', 'Link copiado', 'تم نسخ الرابط'],
  systemShare: ['系统分享', 'System share', 'システム共有', '시스템 공유', 'Partage système', 'System teilen', 'Compartir del sistema', 'Системный доступ', 'Compartilhamento do sistema', 'مشاركة النظام'],
  shareUnsupported: ['当前设备暂不支持系统分享', 'System sharing is not supported on this device', 'この端末はシステム共有に対応していません', '이 기기에서는 시스템 공유를 지원하지 않습니다', 'Le partage système n’est pas disponible', 'Systemteilen wird nicht unterstützt', 'Este dispositivo no admite compartir del sistema', 'Системный доступ не поддерживается', 'Este dispositivo não suporta compartilhamento', 'المشاركة غير مدعومة على هذا الجهاز'],
  shareToFriend: ['分享给好友', 'Share with friends', '友達に共有', '친구에게 공유', 'Partager avec des amis', 'Mit Freunden teilen', 'Compartir con amigos', 'Поделиться с друзьями', 'Compartilhar com amigos', 'مشاركة مع الأصدقاء'],
  shareSent: ['已发送给好友', 'Sent to friends', '友達に送信しました', '친구에게 보냈습니다', 'Envoyé aux amis', 'An Freunde gesendet', 'Enviado a amigos', 'Отправлено друзьям', 'Enviado aos amigos', 'تم الإرسال إلى الأصدقاء'],
  shareNoFriends: ['还没有可以分享的好友', 'No friends to share with yet', '共有できる友達がいません', '공유할 친구가 없습니다', 'Aucun ami disponible', 'Noch keine Freunde', 'Aún no hay amigos', 'Пока нет друзей', 'Ainda não há amigos', 'لا يوجد أصدقاء للمشاركة'],
  shareSelectHint: ['选择一个或多个好友', 'Select one or more friends', '1 人以上選択してください', '한 명 이상 선택하세요', 'Sélectionnez un ou plusieurs amis', 'Einen oder mehrere Freunde wählen', 'Selecciona uno o varios amigos', 'Выберите одного или нескольких друзей', 'Selecione um ou mais amigos', 'اختر صديقًا واحدًا أو أكثر'],
  translate: ['翻译', 'Translate', '翻訳', '번역', 'Traduire', 'Übersetzen', 'Traducir', 'Перевести', 'Traduzir', 'ترجمة'],
  showOriginal: ['查看原文', 'Show original', '原文を表示', '원문 보기', 'Voir l’original', 'Original anzeigen', 'Ver original', 'Показать оригинал', 'Ver original', 'عرض الأصل'],
  hideTranslation: ['收起译文', 'Hide translation', '訳文を隠す', '번역 숨기기', 'Masquer la traduction', 'Übersetzung ausblenden', 'Ocultar traducción', 'Скрыть перевод', 'Ocultar tradução', 'إخفاء الترجمة'],
  translateFailed: ['翻译失败，请重试', 'Translation failed, please retry', '翻訳に失敗しました。再試行してください', '번역에 실패했습니다. 다시 시도하세요', 'Échec de la traduction', 'Übersetzung fehlgeschlagen', 'Error al traducir', 'Ошибка перевода', 'Falha na tradução', 'فشلت الترجمة'],
  voice: ['语音', 'Voice', '音声', '음성', 'Vocal', 'Sprache', 'Voz', 'Голос', 'Voz', 'صوت'],
  holdToTalk: ['按住说话', 'Hold to talk', '押して話す', '길게 눌러 말하기', 'Maintenir pour parler', 'Zum Sprechen halten', 'Mantén para hablar', 'Удерживайте для записи', 'Segure para falar', 'اضغط مع الاستمرار للتحدث'],
  releaseToSend: ['松开发送', 'Release to send', '離して送信', '놓아서 전송', 'Relâcher pour envoyer', 'Loslassen zum Senden', 'Suelta para enviar', 'Отпустите для отправки', 'Solte para enviar', 'أفلت للإرسال'],
  slideUpCancel: ['上滑取消', 'Slide up to cancel', '上にスライドで取消', '위로 밀어 취소', 'Glisser vers le haut pour annuler', 'Nach oben wischen zum Abbrechen', 'Desliza arriba para cancelar', 'Смахните вверх для отмены', 'Deslize para cima para cancelar', 'اسحب لأعلى للإلغاء'],
  recording: ['录音中', 'Recording', '録音中', '녹음 중', 'Enregistrement', 'Aufnahme', 'Grabando', 'Запись', 'Gravando', 'جارٍ التسجيل'],
  voicePermission: ['请允许使用麦克风后再试', 'Allow microphone access and try again', 'マイクの使用を許可してください', '마이크 권한을 허용해 주세요', 'Autorisez le microphone', 'Bitte Mikrofon erlauben', 'Permite el micrófono', 'Разрешите доступ к микрофону', 'Permita o microfone', 'اسمح باستخدام الميكروفون'],
  voiceFailed: ['录音失败，请重试', 'Recording failed, please retry', '録音に失敗しました', '녹음에 실패했습니다', 'Échec de l’enregistrement', 'Aufnahme fehlgeschlagen', 'Error al grabar', 'Ошибка записи', 'Falha na gravação', 'فشل التسجيل'],
  voiceTooShort: ['说话时间太短', 'Too short', '短すぎます', '너무 짧습니다', 'Trop court', 'Zu kurz', 'Demasiado corto', 'Слишком коротко', 'Muito curto', 'قصير جدًا'],
  voiceUnavailable: ['麦克风不可用', 'Microphone unavailable', 'マイクが利用できません', '마이크를 사용할 수 없습니다', 'Microphone indisponible', 'Mikrofon nicht verfügbar', 'Micrófono no disponible', 'Микрофон недоступен', 'Microfone indisponível', 'الميكروفون غير متاح'],
  play: ['播放', 'Play', '再生', '재생', 'Lire', 'Abspielen', 'Reproducir', 'Воспроизвести', 'Reproduzir', 'تشغيل'],
  pause: ['暂停', 'Pause', '一時停止', '일시정지', 'Pause', 'Pause', 'Pausa', 'Пауза', 'Pausar', 'إيقاف مؤقت'],
  visPublic: ['公开可见', 'Public', '公開', '공개', 'Public', 'Öffentlich', 'Público', 'Публично', 'Público', 'عام'],
  visFriends: ['好友可见', 'Friends only', '友達のみ', '친구만', 'Amis uniquement', 'Nur Freunde', 'Solo amigos', 'Только друзья', 'Somente amigos', 'الأصدقاء فقط'],
  visPrivate: ['私密', 'Private', '非公開', '비공개', 'Privé', 'Privat', 'Privado', 'Приватно', 'Privado', 'خاص'],
  visPublicDesc: ['所有用户都可以查看和互动', 'Anyone can view and interact', '全員が閲覧・交流できます', '모든 사용자가 보고 상호작용할 수 있습니다', 'Tout le monde peut voir et interagir', 'Alle können sehen und reagieren', 'Todos pueden ver e interactuar', 'Все могут видеть и реагировать', 'Todos podem ver e interagir', 'يمكن للجميع العرض والتفاعل'],
  visFriendsDesc: ['只有好友可以查看和互动', 'Only friends can view and interact', '友達だけが閲覧・交流できます', '친구만 보고 상호작용할 수 있습니다', 'Seuls les amis peuvent voir', 'Nur Freunde können sehen', 'Solo los amigos pueden ver', 'Только друзья могут видеть', 'Somente amigos podem ver', 'الأصدقاء فقط يمكنهم العرض'],
  visPrivateDesc: ['只有自己可以查看', 'Only you can view', '自分のみ閲覧できます', '나만 볼 수 있습니다', 'Vous seul pouvez voir', 'Nur Sie können sehen', 'Solo tú puedes ver', 'Видите только вы', 'Só você pode ver', 'أنت فقط يمكنك العرض'],
  whoCanSee: ['谁可以看', 'Who can see this', '誰が見られるか', '누가 볼 수 있나요', 'Qui peut voir', 'Wer kann das sehen', 'Quién puede verlo', 'Кто может видеть', 'Quem pode ver', 'من يمكنه العرض'],
  postVisibilityFixed: ['可见范围在发布后不可修改', 'Visibility cannot be changed after posting', '公開範囲は投稿後に変更できません', '공개 범위는 게시 후 변경할 수 없습니다', 'La visibilité ne peut plus être modifiée', 'Sichtbarkeit ist danach fest', 'La visibilidad ya no se puede cambiar', 'Видимость нельзя изменить', 'A visibilidade não pode ser alterada', 'لا يمكن تغيير النطاق بعد النشر'],
  welcomeTitle: ['欢迎来到 Meier Chat', 'Welcome to Meier Chat', 'Meier Chat へようこそ', 'Meier Chat에 오신 것을 환영합니다', 'Bienvenue sur Meier Chat', 'Willkommen bei Meier Chat', 'Bienvenido a Meier Chat', 'Добро пожаловать в Meier Chat', 'Bem-vindo ao Meier Chat', 'مرحبًا بك في Meier Chat'],
  welcomeSub: ['在 Meier Chat 中寻找您的第一位好友', 'Find your first friend on Meier Chat', 'Meier Chat で最初の友達を見つけましょう', 'Meier Chat에서 첫 친구를 찾아보세요', 'Trouvez votre premier ami sur Meier Chat', 'Finde deinen ersten Freund', 'Encuentra a tu primer amigo', 'Найдите первого друга', 'Encontre seu primeiro amigo', 'اعثر على أول صديق لك'],
  createGroup: ['创建群聊', 'New group', 'グループ作成', '그룹 만들기', 'Nouveau groupe', 'Neue Gruppe', 'Nuevo grupo', 'Создать группу', 'Novo grupo', 'مجموعة جديدة'],
  space: ['Meier 时刻', 'Meier Time', 'Meier タイム', 'Meier 타임', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time'],
  addFriend: ['添加好友', 'Add friend', '友達を追加', '친구 추가', 'Ajouter un ami', 'Freund hinzufügen', 'Añadir amigo', 'Добавить друга', 'Adicionar amigo', 'إضافة صديق'],
  addFriendTitle: ['添加新朋友', 'Add a new friend', '新しい友達を追加', '새 친구 추가', 'Ajouter un nouvel ami', 'Neuen Freund hinzufügen', 'Añadir un nuevo amigo', 'Добавить нового друга', 'Adicionar novo amigo', 'إضافة صديق جديد'],
  myId: ['我的 ID', 'My ID', 'マイ ID', '내 ID', 'Mon ID', 'Meine ID', 'Mi ID', 'Мой ID', 'Meu ID', 'معرّفي'],
  friendId: ['好友 ID', 'Friend ID', '友達 ID', '친구 ID', 'ID de l’ami', 'Freund-ID', 'ID del amigo', 'ID друга', 'ID do amigo', 'معرّف الصديق'],
  alreadyFriend: ['已是好友', 'Already friends', 'すでに友達', '이미 친구', 'Déjà amis', 'Bereits Freunde', 'Ya son amigos', 'Уже друзья', 'Já são amigos', 'أصدقاء بالفعل'],
  addFriendAction: ['加好友', 'Add', '追加', '추가', 'Ajouter', 'Hinzufügen', 'Añadir', 'Добавить', 'Adicionar', 'إضافة'],
  requestSent: ['好友申请已发送', 'Friend request sent', '友達申請を送信しました', '친구 요청을 보냈습니다', 'Demande envoyée', 'Freundschaftsanfrage gesendet', 'Solicitud enviada', 'Запрос отправлен', 'Solicitação enviada', 'تم إرسال طلب الصداقة'],
  requestPending: ['等待对方验证', 'Waiting for approval', '相手の承認待ち', '상대방 확인 대기 중', 'En attente de validation', 'Wartet auf Bestätigung', 'Esperando confirmación', 'Ожидает подтверждения', 'Aguardando confirmação', 'بانتظار الموافقة'],
  requestIncomingHint: ['对方已向你发送申请，请到好友申请中接受', 'They already sent you a request — accept it in Friend requests', '相手から申請が届いています。友達申請で承認してください', '상대가 보낸 요청이 있습니다. 친구 요청에서 수락하세요', 'Cette personne vous a déjà envoyé une demande', 'Diese Person hat dir bereits eine Anfrage gesendet', 'Ya te envió una solicitud', 'Вам уже отправили запрос', 'Já enviou uma solicitação', 'أرسل لك طلبًا بالفعل'],
  accept: ['接受', 'Accept', '承認', '수락', 'Accepter', 'Annehmen', 'Aceptar', 'Принять', 'Aceitar', 'قبول'],
  reject: ['拒绝', 'Reject', '拒否', '거절', 'Refuser', 'Ablehnen', 'Rechazar', 'Отклонить', 'Recusar', 'رفض'],
  cancelRequest: ['取消申请', 'Cancel request', '申請を取消', '요청 취소', 'Annuler la demande', 'Anfrage abbrechen', 'Cancelar solicitud', 'Отменить запрос', 'Cancelar solicitação', 'إلغاء الطلب'],
  friendRequests: ['好友申请', 'Friend requests', '友達申請', '친구 요청', 'Demandes d’amis', 'Freundschaftsanfragen', 'Solicitudes de amistad', 'Запросы в друзья', 'Solicitações de amizade', 'طلبات الصداقة'],
  incoming: ['收到的申请', 'Received', '届いた申請', '받은 요청', 'Reçues', 'Erhalten', 'Recibidas', 'Полученные', 'Recebidas', 'الواردة'],
  outgoing: ['我发出的申请', 'Sent', '送った申請', '보낸 요청', 'Envoyées', 'Gesendet', 'Enviadas', 'Отправленные', 'Enviadas', 'المرسلة'],
  noRequests: ['暂时没有好友申请', 'No friend requests yet', '友達申請はありません', '친구 요청이 없습니다', 'Aucune demande', 'Keine Anfragen', 'No hay solicitudes', 'Запросов нет', 'Nenhuma solicitação', 'لا توجد طلبات'],
  requestAccepted: ['已接受好友申请', 'Friend request accepted', '友達申請を承認しました', '친구 요청을 수락했습니다', 'Demande acceptée', 'Anfrage angenommen', 'Solicitud aceptada', 'Запрос принят', 'Solicitação aceita', 'تم قبول الطلب'],
  requestRejected: ['已拒绝好友申请', 'Friend request rejected', '友達申請を拒否しました', '친구 요청을 거절했습니다', 'Demande refusée', 'Anfrage abgelehnt', 'Solicitud rechazada', 'Запрос отклонён', 'Solicitação recusada', 'تم رفض الطلب'],
  requestCancelled: ['已取消好友申请', 'Friend request cancelled', '友達申請を取り消しました', '친구 요청을 취소했습니다', 'Demande annulée', 'Anfrage abgebrochen', 'Solicitud cancelada', 'Запрос отменён', 'Solicitação cancelada', 'تم إلغاء الطلب'],
  noFriends: ['还没有好友', 'No friends yet', 'まだ友達がいません', '아직 친구가 없습니다', 'Pas encore d’amis', 'Noch keine Freunde', 'Aún no hay amigos', 'Пока нет друзей', 'Ainda não há amigos', 'لا يوجد أصدقاء بعد'],
  noChats: ['还没有消息', 'No messages yet', 'メッセージはありません', '메시지가 없습니다', 'Aucun message', 'Keine Nachrichten', 'Sin mensajes', 'Сообщений нет', 'Nenhuma mensagem', 'لا توجد رسائل'],
  messagePlaceholder: ['消息', 'Message', 'メッセージ', '메시지', 'Message', 'Nachricht', 'Mensaje', 'Сообщение', 'Mensagem', 'رسالة'],
  online: ['在线', 'Online', 'オンライン', '온라인', 'En ligne', 'Online', 'En línea', 'В сети', 'Online', 'متصل'],
  offline: ['离线', 'Offline', 'オフライン', '오프라인', 'Hors ligne', 'Offline', 'Desconectado', 'Не в сети', 'Offline', 'غير متصل'],
  noMessages: ['还没有消息', 'No messages yet', 'まだメッセージがありません', '아직 메시지가 없습니다', 'Aucun message', 'Noch keine Nachrichten', 'Aún no hay mensajes', 'Сообщений пока нет', 'Ainda não há mensagens', 'لا توجد رسائل بعد'],
  today: ['今天', 'Today', '今日', '오늘', 'Aujourd’hui', 'Heute', 'Hoy', 'Сегодня', 'Hoje', 'اليوم'],
  justNow: ['刚刚', 'now', 'たった今', '방금', 'à l’instant', 'gerade', 'ahora', 'только что', 'agora', 'الآن'],
  yesterday: ['昨天', 'Yesterday', '昨日', '어제', 'Hier', 'Gestern', 'Ayer', 'Вчера', 'Ontem', 'أمس'],
  voicePreview: ['[语音]', '[Voice]', '[音声]', '[음성]', '[Vocal]', '[Sprache]', '[Voz]', '[Голос]', '[Voz]', '[صوت]'],
  imagePreview: ['[图片]', '[Image]', '[画像]', '[사진]', '[Image]', '[Bild]', '[Imagen]', '[Изображение]', '[Imagem]', '[صورة]'],
  filePreview: ['[文件]', '[File]', '[ファイル]', '[파일]', '[Fichier]', '[Datei]', '[Archivo]', '[Файл]', '[Arquivo]', '[ملف]'],
  stickerPreview: ['[大表情]', '[Sticker]', '[スタンプ]', '[스티커]', '[Sticker]', '[Sticker]', '[Sticker]', '[Стикер]', '[Figurinha]', '[ملصق]'],
  postPreview: ['[分享了动态]', '[Shared post]', '[投稿を共有]', '[게시물 공유]', '[Post partagé]', '[Beitrag geteilt]', '[Publicación compartida]', '[Пост опубликован]', '[Post compartilhado]', '[منشور مشترك]'],
  sharedPost: ['分享了动态', 'Shared a post', '投稿を共有しました', '게시물을 공유했습니다', 'A partagé un post', 'Hat einen Beitrag geteilt', 'Compartió una publicación', 'Поделился постом', 'Compartilhou um post', 'شارك منشورًا'],
  noPermissionPost: ['暂无权限查看该动态', 'You do not have permission to view this post', 'この投稿を見る権限がありません', '이 게시물을 볼 권한이 없습니다', 'Vous n’avez pas la permission', 'Keine Berechtigung', 'No tienes permiso', 'Нет доступа', 'Sem permissão', 'لا تملك صلاحية العرض'],
  members: ['成员', 'Members', 'メンバー', '멤버', 'Membres', 'Mitglieder', 'Miembros', 'Участники', 'Membros', 'الأعضاء'],
  groupInfo: ['群信息', 'Group info', 'グループ情報', '그룹 정보', 'Infos du groupe', 'Gruppeninfo', 'Info del grupo', 'О группе', 'Info do grupo', 'معلومات المجموعة'],
  inviteMembers: ['邀请成员', 'Invite members', 'メンバーを招待', '멤버 초대', 'Inviter des membres', 'Mitglieder einladen', 'Invitar miembros', 'Пригласить участников', 'Convidar membros', 'دعوة أعضاء'],
  leaveGroup: ['退出群聊', 'Leave group', 'グループを退出', '그룹 나가기', 'Quitter le groupe', 'Gruppe verlassen', 'Salir del grupo', 'Покинуть группу', 'Sair do grupo', 'مغادرة المجموعة'],
  leaveGroupConfirm: ['退出后将从群聊中移除，无法继续查看群消息', 'You will be removed and cannot read new messages', '退出するとメッセージを閲覧できなくなります', '나가면 새 메시지를 볼 수 없습니다', 'Vous ne pourrez plus lire les messages', 'Du kannst keine Nachrichten mehr lesen', 'Ya no podrás leer los mensajes', 'Вы больше не сможете читать сообщения', 'Você não poderá mais ler as mensagens', 'لن تتمكن من قراءة الرسائل بعد الآن'],
  leftGroup: ['已退出群聊', 'Left the group', 'グループを退出しました', '그룹에서 나갔습니다', 'Groupe quitté', 'Gruppe verlassen', 'Saliste del grupo', 'Вы покинули группу', 'Você saiu do grupo', 'غادرت المجموعة'],
  noInviteFriends: ['没有可以邀请的好友', 'No friends available to invite', '招待できる友達がいません', '초대할 친구가 없습니다', 'Aucun ami à inviter', 'Keine Freunde zum Einladen', 'No hay amigos para invitar', 'Некого пригласить', 'Nenhum amigo para convidar', 'لا يوجد أصدقاء لدعوتهم'],
  invitedMembers: ['已邀请成员', 'Members invited', 'メンバーを招待しました', '멤버를 초대했습니다', 'Membres invités', 'Mitglieder eingeladen', 'Miembros invitados', 'Участники приглашены', 'Membros convidados', 'تمت دعوة الأعضاء'],
  viewProfile: ['查看主页', 'View profile', 'プロフィールを見る', '프로필 보기', 'Voir le profil', 'Profil ansehen', 'Ver perfil', 'Открыть профиль', 'Ver perfil', 'عرض الملف'],
  taMeier: ['Ta 的 Meier 时刻', 'Their Meier Time', '相手の Meier タイム', '상대의 Meier 타임', 'Son Meier Time', 'Deren Meier Time', 'Su Meier Time', 'Их Meier Time', 'O Meier Time dele', 'Meier Time الخاص به'],
  deleteFriend: ['删除好友', 'Remove friend', '友達を削除', '친구 삭제', 'Supprimer l’ami', 'Freund entfernen', 'Eliminar amigo', 'Удалить друга', 'Remover amigo', 'إزالة صديق'],
  startDate: ['开始日期', 'Start date', '開始日', '시작일', 'Date de début', 'Startdatum', 'Fecha de inicio', 'Дата начала', 'Data de início', 'تاريخ البداية'],
  meierSection: ['Meier 时刻', 'Meier Time', 'Meier タイム', 'Meier 타임', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time'],
  meierNickname: ['Meier 时刻昵称', 'Meier Time nickname', 'Meier タイムの名前', 'Meier 타임 닉네임', 'Pseudo Meier Time', 'Meier-Time-Name', 'Nombre en Meier Time', 'Ник в Meier Time', 'Nome no Meier Time', 'اسم Meier Time'],
  meierNicknameUnset: ['未设置', 'Not set', '未設定', '설정 안 됨', 'Non défini', 'Nicht festgelegt', 'Sin definir', 'Не задан', 'Não definido', 'غير محدد'],
  setNow: ['去设置', 'Set now', '設定する', '설정하기', 'Définir', 'Festlegen', 'Definir', 'Настроить', 'Definir', 'تعيين'],
  meierNicknameHint: ['只用于 Meier 时刻，不影响账号昵称和账号搜索', 'Only used in Meier Time, not for account search', 'Meier タイム専用です', 'Meier 타임에서만 사용됩니다', 'Uniquement pour Meier Time', 'Nur für Meier Time', 'Solo para Meier Time', 'Только для Meier Time', 'Somente para o Meier Time', 'لـ Meier Time فقط'],
  editHandle: ['@名称', '@name', '@名前', '@이름', '@nom', '@Name', '@nombre', '@имя', '@nome', '@الاسم'],
  follows: ['关注', 'Following', 'フォロー', '팔로우', 'Abonnements', 'Gefolgt', 'Siguiendo', 'Подписки', 'Seguindo', 'المتابعات'],
  reposts: ['转发', 'Reposts', 'リポスト', '리포스트', 'Reposts', 'Reposts', 'Reposteos', 'Репосты', 'Reposts', 'إعادة النشر'],
  repostedBy: ['转发了 {name} 的动态', 'Reposted {name}', '{name} の投稿をリポスト', '{name}의 게시물을 리포스트했습니다', 'A reposté {name}', 'Hat {name} repostet', 'Reposteó a {name}', 'Репост {name}', 'Repostou {name}', 'أعاد نشر {name}'],
  noReposts: ['还没有转发过帖子', 'No reposts yet', 'まだリポストがありません', '아직 리포스트가 없습니다', 'Aucun repost', 'Noch keine Reposts', 'Aún no hay reposteos', 'Репостов пока нет', 'Ainda não há reposts', 'لا توجد إعادة نشر بعد'],
  noFollows: ['还没有关注的用户', 'Not following anyone yet', 'まだ誰もフォローしていません', '아직 팔로우한 사용자가 없습니다', 'Aucun abonnement', 'Noch niemandem gefolgt', 'Aún no sigues a nadie', 'Вы пока ни на кого не подписаны', 'Ainda não segue ninguém', 'لا تتابع أحدًا بعد'],
  composerPlaceholder: ['通过 Meier 时刻看见世界', 'See the world through Meier Time', 'Meier タイムで世界を見よう', 'Meier 타임으로 세상을 보세요', 'Voir le monde via Meier Time', 'Die Welt mit Meier Time sehen', 'Ve el mundo con Meier Time', 'Смотрите мир в Meier Time', 'Veja o mundo no Meier Time', 'شاهد العالم عبر Meier Time'],
  emptyFeed: ['还没有动态', 'No posts yet', 'まだ投稿がありません', '아직 게시물이 없습니다', 'Aucun post', 'Noch keine Beiträge', 'Aún no hay publicaciones', 'Постов пока нет', 'Ainda não há posts', 'لا توجد منشورات بعد'],
  emptyFeedSub: ['发一条，配张图片或文件', 'Post something with an image or file', '画像やファイルを添えて投稿しましょう', '사진이나 파일과 함께 게시해 보세요', 'Publiez avec une image ou un fichier', 'Poste mit Bild oder Datei', 'Publica con una imagen o archivo', 'Опубликуйте с изображением или файлом', 'Publique com imagem ou arquivo', 'انشر مع صورة أو ملف'],
  noPosts: ['还没有发过 Meier 时刻', 'No Meier Time posts yet', 'まだ Meier タイムの投稿がありません', '아직 Meier 타임 게시물이 없습니다', 'Aucun post Meier Time', 'Noch keine Meier-Time-Beiträge', 'Aún no hay posts de Meier Time', 'Постов в Meier Time нет', 'Ainda não há posts no Meier Time', 'لا توجد منشورات Meier Time بعد'],
  noPostsBy: ['{name} 还没有发过 Meier 时刻', '{name} has no Meier Time posts yet', '{name} はまだ Meier タイムの投稿がありません', '{name}님은 아직 Meier 타임 게시물이 없습니다', '{name} n’a encore aucun post', '{name} hat noch keine Beiträge', '{name} aún no tiene publicaciones', 'У {name} пока нет постов', '{name} ainda não tem posts', 'لا توجد منشورات لـ {name} بعد'],
  deletePost: ['删除动态', 'Delete post', '投稿を削除', '게시물 삭제', 'Supprimer le post', 'Beitrag löschen', 'Eliminar publicación', 'Удалить пост', 'Excluir post', 'حذف المنشور'],
  deleteComment: ['删除评论', 'Delete comment', 'コメントを削除', '댓글 삭제', 'Supprimer le commentaire', 'Kommentar löschen', 'Eliminar comentario', 'Удалить комментарий', 'Excluir comentário', 'حذف التعليق'],
  deleteCommentConfirm: ['删除这条评论？', 'Delete this comment?', 'このコメントを削除しますか？', '이 댓글을 삭제할까요?', 'Supprimer ce commentaire ?', 'Diesen Kommentar löschen?', '¿Eliminar este comentario?', 'Удалить этот комментарий?', 'Excluir este comentário?', 'حذف هذا التعليق؟'],
  deletePostConfirm: ['删除这条动态？', 'Delete this post?', 'この投稿を削除しますか？', '이 게시물을 삭제할까요?', 'Supprimer ce post ?', 'Diesen Beitrag löschen?', '¿Eliminar esta publicación?', 'Удалить этот пост?', 'Excluir este post?', 'حذف هذا المنشور؟'],
  viewDetail: ['查看详情', 'View post', '詳細を見る', '자세히 보기', 'Voir le post', 'Beitrag ansehen', 'Ver publicación', 'Открыть пост', 'Ver post', 'عرض المنشور'],
  expand: ['展开全文', 'Show more', '全文を表示', '더 보기', 'Voir plus', 'Mehr anzeigen', 'Ver más', 'Показать полностью', 'Ver mais', 'عرض المزيد'],
  collapse: ['收起', 'Show less', '閉じる', '접기', 'Voir moins', 'Weniger anzeigen', 'Ver menos', 'Свернуть', 'Ver menos', 'عرض أقل'],
  commentsCount: ['条回复', 'replies', '件の返信', '개의 답글', 'réponses', 'Antworten', 'respuestas', 'ответов', 'respostas', 'ردود'],
  likesCount: ['次赞', 'likes', '件のいいね', '개의 좋아요', 'mentions J’aime', 'Gefällt mir', 'me gusta', 'лайков', 'curtidas', 'إعجابات'],
  repostsCount: ['次转发', 'reposts', '件のリポスト', '개의 리포스트', 'reposts', 'Reposts', 'reposts', 'репостов', 'reposts', 'إعادة نشر'],
  replyPlaceholder: ['回复…', 'Reply…', '返信…', '답글…', 'Répondre…', 'Antworten…', 'Responder…', 'Ответить…', 'Responder…', 'رد…'],
  replyTo: ['回复', 'Replying to', '返信先', '답글 대상', 'En réponse à', 'Antwort an', 'Respondiendo a', 'Ответ', 'Respondendo a', 'ردًا على'],
  notificationsEmpty: ['暂时没有新通知', 'No notifications yet', '新しい通知はありません', '새 알림이 없습니다', 'Aucune notification', 'Keine Mitteilungen', 'No hay notificaciones', 'Уведомлений нет', 'Nenhuma notificação', 'لا توجد إشعارات'],
  readAll: ['全部已读', 'Mark all read', 'すべて既読', '모두 읽음', 'Tout marquer lu', 'Alle gelesen', 'Marcar todo leído', 'Прочитать все', 'Marcar tudo como lido', 'تحديد الكل كمقروء'],
  loginTo: ['登录到', 'Sign in to', 'ログイン', '로그인', 'Connexion à', 'Anmelden bei', 'Iniciar sesión en', 'Войти в', 'Entrar em', 'تسجيل الدخول إلى'],
  register: ['注册', 'Sign up', '登録', '가입', 'S’inscrire', 'Registrieren', 'Registrarse', 'Регистрация', 'Cadastrar', 'إنشاء حساب'],
  loginSub: ['在 Meier Chat 中会见朋友', 'Meet friends on Meier Chat', 'Meier Chat で友達に会おう', 'Meier Chat에서 친구를 만나세요', 'Retrouvez vos amis sur Meier Chat', 'Triff Freunde auf Meier Chat', 'Encuentra amigos en Meier Chat', 'Встречайте друзей в Meier Chat', 'Encontre amigos no Meier Chat', 'التقِ بأصدقائك على Meier Chat'],
  registerSub: ['欢迎加入 Meier Chat 世界', 'Welcome to the world of Meier Chat', 'Meier Chat の世界へようこそ', 'Meier Chat 세계에 오신 것을 환영합니다', 'Bienvenue dans Meier Chat', 'Willkommen in der Welt von Meier Chat', 'Bienvenido al mundo de Meier Chat', 'Добро пожаловать в мир Meier Chat', 'Bem-vindo ao mundo do Meier Chat', 'مرحبًا بك في عالم Meier Chat'],
  login: ['登录', 'Sign in', 'ログイン', '로그인', 'Se connecter', 'Anmelden', 'Entrar', 'Войти', 'Entrar', 'تسجيل الدخول'],
  registerEnter: ['注册并进入', 'Sign up & enter', '登録して開始', '가입하고 시작', 'S’inscrire et entrer', 'Registrieren & starten', 'Registrarse y entrar', 'Зарегистрироваться', 'Cadastrar e entrar', 'إنشاء حساب ودخول'],
  accountLabel: ['账号', 'Account', 'アカウント', '계정', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب'],
  passwordLabel: ['密码', 'Password', 'パスワード', '비밀번호', 'Mot de passe', 'Passwort', 'Contraseña', 'Пароль', 'Senha', 'كلمة المرور'],
  noAccount: ['没有 Meier Chat 账号？', 'No Meier Chat account?', 'Meier Chat アカウントをお持ちでない方', 'Meier Chat 계정이 없나요?', 'Pas de compte Meier Chat ?', 'Kein Meier-Chat-Konto?', '¿No tienes cuenta?', 'Нет аккаунта Meier Chat?', 'Não tem conta?', 'ليس لديك حساب؟'],
  registerNow: ['立即注册', 'Sign up now', '今すぐ登録', '지금 가입', 'S’inscrire maintenant', 'Jetzt registrieren', 'Regístrate ahora', 'Зарегистрироваться сейчас', 'Cadastre-se agora', 'سجّل الآن'],
  haveAccount: ['我有 Meier Chat 账户', 'I have a Meier Chat account', 'Meier Chat アカウントを持っています', 'Meier Chat 계정이 있습니다', 'J’ai un compte Meier Chat', 'Ich habe ein Meier-Chat-Konto', 'Tengo una cuenta de Meier Chat', 'У меня есть аккаунт Meier Chat', 'Tenho uma conta Meier Chat', 'لدي حساب Meier Chat'],
  inviteCode: ['输入邀请码', 'Enter invite code', '招待コードを入力', '초대 코드 입력', 'Code d’invitation', 'Einladungscode', 'Código de invitación', 'Код приглашения', 'Código de convite', 'رمز الدعوة'],
  personalizeTitle: ['个性化您的 Meier Chat', 'Personalize your Meier Chat', 'Meier Chat をカスタマイズ', 'Meier Chat 꾸미기', 'Personnalisez Meier Chat', 'Meier Chat personalisieren', 'Personaliza tu Meier Chat', 'Настройте Meier Chat', 'Personalize seu Meier Chat', 'خصّص Meier Chat'],
  clickAvatar: ['点击选择头像', 'Tap to choose an avatar', 'タップしてアバターを選択', '눌러서 아바타 선택', 'Touchez pour choisir', 'Tippen für Avatar', 'Toca para elegir avatar', 'Нажмите для выбора', 'Toque para escolher', 'اضغط لاختيار صورة'],
  nickname: ['昵称', 'Nickname', 'ニックネーム', '닉네임', 'Pseudo', 'Spitzname', 'Apodo', 'Никнейм', 'Apelido', 'الاسم'],
  enterMeier: ['进入 Meier Chat', 'Enter Meier Chat', 'Meier Chat に入る', 'Meier Chat 시작', 'Entrer dans Meier Chat', 'Meier Chat betreten', 'Entrar en Meier Chat', 'Войти в Meier Chat', 'Entrar no Meier Chat', 'دخول Meier Chat'],
  welcomeMeier: ['欢迎来到 Meier Chat', 'Welcome to Meier Chat', 'Meier Chat へようこそ', 'Meier Chat에 오신 것을 환영합니다', 'Bienvenue sur Meier Chat', 'Willkommen bei Meier Chat', 'Bienvenido a Meier Chat', 'Добро пожаловать в Meier Chat', 'Bem-vindo ao Meier Chat', 'مرحبًا بك في Meier Chat'],
  personalization: ['个性化', 'Appearance', '外観', '테마', 'Apparence', 'Darstellung', 'Apariencia', 'Оформление', 'Aparência', 'المظهر'],
  themeSystem: ['跟随系统', 'System', 'システム', '시스템', 'Système', 'System', 'Sistema', 'Системная', 'Sistema', 'النظام'],
  themeLight: ['浅色', 'Light', 'ライト', '라이트', 'Clair', 'Hell', 'Claro', 'Светлая', 'Claro', 'فاتح'],
  themeDark: ['深色', 'Dark', 'ダーク', '다크', 'Sombre', 'Dunkel', 'Oscuro', 'Тёмная', 'Escuro', 'داكن'],
  themeHint: ['选择应用的外观，跟随系统会随手机的深浅色切换', 'Choose the app appearance; System follows your device', '外観を選択します', '앱 테마를 선택하세요', 'Choisissez l’apparence de l’application', 'Wähle das Erscheinungsbild', 'Elige la apariencia', 'Выберите оформление', 'Escolha a aparência', 'اختر مظهر التطبيق'],
  selected: ['已选', 'Selected', '選択中', '선택됨', 'Sélectionné', 'Ausgewählt', 'Seleccionado', 'Выбрано', 'Selecionado', 'محدد'],
  addedHome: ['已添加到桌面', 'Added to home screen', 'ホーム画面に追加しました', '홈 화면에 추가되었습니다', 'Ajouté à l’écran d’accueil', 'Zum Startbildschirm hinzugefügt', 'Añadido a inicio', 'Добавлено на главный экран', 'Adicionado à tela inicial', 'تمت الإضافة إلى الشاشة'],
  installHint: ['点地址栏右侧的安装图标，即可添加到桌面', 'Tap the install icon in the address bar to add it', 'アドレスバーのインストールアイコンをタップ', '주소창의 설치 아이콘을 누르세요', 'Touchez l’icône d’installation', 'Tippe auf das Installationssymbol', 'Toca el icono de instalación', 'Нажмите значок установки', 'Toque no ícone de instalação', 'اضغط على أيقونة التثبيت'],
  gotIt: ['知道了', 'Got it', '了解', '확인', 'Compris', 'Verstanden', 'Entendido', 'Понятно', 'Entendi', 'فهمت'],
  addToHome: ['添加到桌面', 'Add to home', 'ホーム画面に追加', '홈 화면에 추가', 'Ajouter à l’écran', 'Zum Startbildschirm', 'Añadir a inicio', 'На главный экран', 'Adicionar à tela', 'إضافة إلى الشاشة'],
  nicknameRow: ['昵称', 'Nickname', 'ニックネーム', '닉네임', 'Pseudo', 'Spitzname', 'Apodo', 'Никнейм', 'Apelido', 'الاسم'],
  accountSection: ['账号', 'Account', 'アカウント', '계정', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب'],
  settingsSection: ['设置', 'Settings', '設定', '설정', 'Paramètres', 'Einstellungen', 'Ajustes', 'Настройки', 'Configurações', 'الإعدادات'],
  groupNameLabel: ['群聊名称', 'Group name', 'グループ名', '그룹 이름', 'Nom du groupe', 'Gruppenname', 'Nombre del grupo', 'Название группы', 'Nome do grupo', 'اسم المجموعة'],
  selectMembers: ['选择成员', 'Select members', 'メンバーを選択', '멤버 선택', 'Choisir des membres', 'Mitglieder wählen', 'Elegir miembros', 'Выбрать участников', 'Selecionar membros', 'اختيار الأعضاء'],
  createGroupAction: ['创建群聊', 'Create group', 'グループを作成', '그룹 만들기', 'Créer le groupe', 'Gruppe erstellen', 'Crear grupo', 'Создать группу', 'Criar grupo', 'إنشاء مجموعة'],
  noFriendsInvite: ['还没有好友，先去添加好友吧', 'No friends yet — add some first', '友達がいません。先に追加してください', '친구가 없습니다. 먼저 추가하세요', 'Ajoutez d’abord des amis', 'Füge zuerst Freunde hinzu', 'Primero añade amigos', 'Сначала добавьте друзей', 'Adicione amigos primeiro', 'أضف أصدقاء أولًا'],
  changeGroupAvatar: ['点击圆形区域选择群头像', 'Tap the circle to choose a group avatar', '円をタップして画像を選択', '원을 눌러 그룹 사진 선택', 'Touchez le cercle', 'Kreis antippen', 'Toca el círculo', 'Нажмите на круг', 'Toque no círculo', 'اضغط الدائرة'],
  groupCreated: ['群聊已创建', 'Group created', 'グループを作成しました', '그룹이 생성되었습니다', 'Groupe créé', 'Gruppe erstellt', 'Grupo creado', 'Группа создана', 'Grupo criado', 'تم إنشاء المجموعة'],
  groupUpdated: ['群资料已更新', 'Group updated', 'グループ情報を更新しました', '그룹 정보가 업데이트되었습니다', 'Groupe mis à jour', 'Gruppe aktualisiert', 'Grupo actualizado', 'Группа обновлена', 'Grupo atualizado', 'تم تحديث المجموعة'],
  groupOnlyOwner: ['只有群主可以修改群资料', 'Only the owner can edit group info', 'グループ管理者のみ編集できます', '그룹 소유자만 수정할 수 있습니다', 'Seul le propriétaire peut modifier', 'Nur der Besitzer kann bearbeiten', 'Solo el propietario puede editar', 'Изменять может только владелец', 'Somente o dono pode editar', 'المالك فقط يمكنه التعديل'],
  memberCountSuffix: ['位成员', 'members', '人のメンバー', '명의 멤버', 'membres', 'Mitglieder', 'miembros', 'участников', 'membros', 'أعضاء'],
  addMeierNickname: ['设置 Meier 时刻昵称', 'Set Meier Time nickname', 'Meier タイムの名前を設定', 'Meier 타임 닉네임 설정', 'Définir le pseudo Meier Time', 'Meier-Time-Namen festlegen', 'Definir nombre de Meier Time', 'Задать ник в Meier Time', 'Definir nome do Meier Time', 'تعيين اسم Meier Time'],
  handleHint: ['3-20 位中文、字母、数字或下划线，不能重复', '3–20 letters, numbers, Chinese or underscores, must be unique', '3〜20 文字。重複不可', '3~20자, 중복 불가', '3 à 20 caractères, unique', '3–20 Zeichen, eindeutig', '3–20 caracteres, único', '3–20 символов, уникально', '3–20 caracteres, único', '3–20 حرفًا، فريد'],
  handleTaken: ['该名称已被使用', 'This name is already taken', 'この名前は使用されています', '이미 사용 중인 이름입니다', 'Ce nom est déjà pris', 'Dieser Name ist vergeben', 'Este nombre ya está en uso', 'Это имя уже занято', 'Este nome já está em uso', 'هذا الاسم مستخدم بالفعل'],
  maxAttachments: ['最多 4 个附件', 'Up to 4 attachments', '添付は最大 4 件', '첨부는 최대 4개', '4 pièces jointes maximum', 'Maximal 4 Anhänge', 'Máximo 4 adjuntos', 'Максимум 4 вложения', 'Máximo de 4 anexos', '4 مرفقات كحد أقصى'],
  fileTooLarge: ['文件不能超过 8MB', 'File must be under 8MB', 'ファイルは 8MB 以下にしてください', '파일은 8MB 이하여야 합니다', 'Fichier de 8 Mo maximum', 'Datei maximal 8 MB', 'Archivo máximo 8 MB', 'Файл не больше 8 МБ', 'Arquivo até 8 MB', 'الملف حتى 8 ميغابايت'],
  errUploadAudio: ['语音上传失败，请重试', 'Voice upload failed, please retry', '音声の送信に失敗しました', '음성 업로드에 실패했습니다', 'Échec de l’envoi vocal', 'Sprachversand fehlgeschlagen', 'Error al enviar voz', 'Не удалось отправить голос', 'Falha ao enviar voz', 'فشل رفع الصوت'],
  sendFailed: ['发送失败，请重试', 'Send failed, please retry', '送信に失敗しました', '전송에 실패했습니다', 'Échec de l’envoi', 'Senden fehlgeschlagen', 'Error al enviar', 'Ошибка отправки', 'Falha ao enviar', 'فشل الإرسال'],
  translationOriginal: ['原文', 'Original', '原文', '원문', 'Original', 'Original', 'Original', 'Оригинал', 'Original', 'الأصل'],
  translationLabel: ['译文', 'Translation', '翻訳', '번역', 'Traduction', 'Übersetzung', 'Traducción', 'Перевод', 'Tradução', 'الترجمة'],
  followEmptyAction: ['去发现用户', 'Discover people', 'ユーザーを探す', '사용자 찾기', 'Découvrir', 'Personen entdecken', 'Descubrir', 'Найти людей', 'Descobrir', 'اكتشف أشخاصًا'],
  sharedPostOpen: ['查看动态', 'Open post', '投稿を見る', '게시물 열기', 'Voir le post', 'Beitrag öffnen', 'Ver publicación', 'Открыть пост', 'Ver post', 'عرض المنشور'],
  postUnavailable: ['动态不可查看', 'Post unavailable', '投稿を表示できません', '게시물을 볼 수 없습니다', 'Post indisponible', 'Beitrag nicht verfügbar', 'Publicación no disponible', 'Пост недоступен', 'Post indisponível', 'المنشور غير متاح'],
  onlineStatus: ['在线', 'Online', 'オンライン', '온라인', 'En ligne', 'Online', 'En línea', 'В сети', 'Online', 'متصل'],
  offlineStatus: ['离线', 'Offline', 'オフライン', '오프라인', 'Hors ligne', 'Offline', 'Desconectado', 'Не в сети', 'Offline', 'غير متصل'],
  typing: ['正在输入…', 'typing…', '入力中…', '입력 중…', 'écrit…', 'schreibt…', 'escribiendo…', 'печатает…', 'digitando…', 'يكتب…'],
  seen: ['已读', 'Read', '既読', '읽음', 'Lu', 'Gelesen', 'Leído', 'Прочитано', 'Lido', 'مقروء'],
  deleteFriendConfirm: ['删除好友后聊天记录和空间都会清空', 'This removes the chat and space', 'チャットとスペースが削除されます', '채팅과 공간이 삭제됩니다', 'Le chat et l’espace seront supprimés', 'Chat und Space werden gelöscht', 'Se borrarán el chat y el espacio', 'Чат и пространство будут удалены', 'O chat e o espaço serão apagados', 'سيُحذف الدردشة والمساحة'],
  logoutConfirm: ['退出后需要重新登录才能继续聊天', 'You will need to sign in again', '再度ログインが必要です', '다시 로그인해야 합니다', 'Vous devrez vous reconnecter', 'Du musst dich erneut anmelden', 'Tendrás que iniciar sesión de nuevo', 'Придётся войти снова', 'Você precisará entrar novamente', 'ستحتاج إلى تسجيل الدخول مجددًا'],
  notificationUnsupported: ['当前浏览器不支持系统通知', 'Notifications are not supported', '通知に対応していません', '알림을 지원하지 않습니다', 'Notifications non prises en charge', 'Mitteilungen nicht unterstützt', 'Notificaciones no compatibles', 'Уведомления не поддерживаются', 'Notificações não suportadas', 'الإشعارات غير مدعومة'],
  noNewNotifications: ['暂时没有新通知', 'No new notifications', '新しい通知はありません', '새 알림이 없습니다', 'Aucune nouvelle notification', 'Keine neuen Mitteilungen', 'No hay notificaciones nuevas', 'Новых уведомлений нет', 'Nenhuma notificação nova', 'لا إشعارات جديدة'],
  notifFollow: ['关注了你', 'followed you', 'あなたをフォローしました', '회원님을 팔로우했습니다', 'vous a suivi', 'folgt dir', 'te siguió', 'подписался на вас', 'seguiu você', 'تابعك'],
  notifComment: ['评论了你', 'commented on your post', 'あなたにコメントしました', '회원님에게 댓글을 남겼습니다', 'a commenté votre post', 'hat kommentiert', 'comentó tu publicación', 'прокомментировал', 'comentou seu post', 'علّق على منشورك'],
  notifReply: ['回复了你', 'replied to you', 'あなたに返信しました', '회원님에게 답글을 남겼습니다', 'vous a répondu', 'hat dir geantwortet', 'te respondió', 'ответил вам', 'respondeu você', 'رد عليك'],
  notifMention: ['在评论中 @ 了你', 'mentioned you', 'コメントであなたを @ しました', '댓글에서 회원님을 @했습니다', 'vous a mentionné', 'hat dich erwähnt', 'te mencionó', 'упомянул вас', 'mencionou você', 'أشار إليك'],
  notifLike: ['赞了你的动态', 'liked your post', 'あなたの投稿にいいねしました', '회원님의 게시물을 좋아합니다', 'a aimé votre post', 'gefällt dein Beitrag', 'le gustó tu publicación', 'оценил ваш пост', 'curtiu seu post', 'أعجب بمنشورك'],
  notifRepost: ['转发了你的动态', 'reposted your post', 'あなたの投稿をリポストしました', '회원님의 게시물을 리포스트했습니다', 'a reposté votre post', 'hat deinen Beitrag repostet', 'reposteó tu publicación', 'сделал репост', 'repostou seu post', 'أعاد نشر منشورك'],
  postsSection: ['帖子', 'Posts', '投稿', '게시물', 'Posts', 'Beiträge', 'Publicaciones', 'Посты', 'Posts', 'المنشورات'],
  usersSection: ['用户', 'People', 'ユーザー', '사용자', 'Personnes', 'Personen', 'Personas', 'Люди', 'Pessoas', 'الأشخاص'],
  loadFailed: ['加载失败', 'Failed to load', '読み込みに失敗', '불러오기 실패', 'Échec du chargement', 'Laden fehlgeschlagen', 'Error al cargar', 'Ошибка загрузки', 'Falha ao carregar', 'فشل التحميل'],
  requestSentShort: ['已申请', 'Requested', '申請済み', '요청함', 'Demandé', 'Angefragt', 'Solicitado', 'Запрос отправлен', 'Solicitado', 'تم الطلب'],
  friendsSection: ['好友', 'Friends', '友達', '친구', 'Amis', 'Freunde', 'Amigos', 'Друзья', 'Amigos', 'الأصدقاء'],
  chatsSection: ['聊天', 'Chats', 'チャット', '채팅', 'Discussions', 'Chats', 'Chats', 'Чаты', 'Conversas', 'الدردشات'],
  groupsSection: ['群聊', 'Groups', 'グループ', '그룹', 'Groupes', 'Gruppen', 'Grupos', 'Группы', 'Grupos', 'المجموعات'],
  accountSearchPlaceholder: ['输入好友 ID 或账号', 'Enter friend ID or account', '友達 ID またはアカウント', '친구 ID 또는 계정', 'ID ou compte de l’ami', 'Freund-ID oder Konto', 'ID o cuenta del amigo', 'ID или аккаунт друга', 'ID ou conta do amigo', 'معرّف أو حساب الصديق'],
  notFoundId: ['没有找到这个 ID', 'No user found for this ID', 'この ID のユーザーが見つかりません', '이 ID의 사용자를 찾을 수 없습니다', 'Aucun utilisateur pour cet ID', 'Kein Nutzer gefunden', 'No se encontró el ID', 'Пользователь не найден', 'ID não encontrado', 'لم يتم العثور على هذا المعرّف'],
  languageRow: ['语言', 'Language', '言語', '언어', 'Langue', 'Sprache', 'Idioma', 'Язык', 'Idioma', 'اللغة'],
  chooseLanguage: ['选择语言', 'Choose language', '言語を選択', '언어 선택', 'Choisir la langue', 'Sprache wählen', 'Elegir idioma', 'Выберите язык', 'Escolher idioma', 'اختر اللغة'],
  verifiedBadge: ['官方认证', 'Verified', '公式認証', '공식 인증', 'Compte vérifié', 'Verifiziert', 'Cuenta verificada', 'Подтверждён', 'Conta verificada', 'موثّق'],
  msgRecalled: ['该讯息已被撤回', 'This message was recalled', 'このメッセージは撤回されました', '이 메시지는 회수되었습니다', 'Ce message a été retiré', 'Diese Nachricht wurde zurückgerufen', 'Este mensaje fue retirado', 'Сообщение отозвано', 'Esta mensagem foi retirada', 'تم سحب هذه الرسالة'],
  recalledByOwner: ['该讯息已被群主撤回', 'This message was recalled by the group owner', 'このメッセージはグループ管理者に撤回されました', '그룹 소유자가 이 메시지를 회수했습니다', 'Message retiré par le propriétaire', 'Vom Gruppenbesitzer zurückgerufen', 'Mensaje retirado por el propietario', 'Сообщение отозвано владельцем группы', 'Mensagem retirada pelo dono do grupo', 'تم سحب الرسالة بواسطة مالك المجموعة'],
  recall: ['撤回', 'Recall', '撤回', '회수', 'Retirer', 'Zurückrufen', 'Retirar', 'Отозвать', 'Retirar', 'سحب'],
  recalledToast: ['已撤回', 'Recalled', '撤回しました', '회수했습니다', 'Retiré', 'Zurückgerufen', 'Retirado', 'Отозвано', 'Retirado', 'تم السحب'],
  banTitle: ['您已违反 Meier 时刻规则', 'You have violated Meier Time rules', 'Meier タイムの規則に違反しました', 'Meier 타임 규칙을 위반했습니다', 'Vous avez enfreint les règles', 'Sie haben die Regeln verstoßen', 'Has incumplido las normas', 'Вы нарушили правила', 'Você violou as regras', 'لقد خالفت قواعد Meier Time'],
  banLimited: ['您的账号已被限制使用 Meier 时刻。封禁将于 {end} 解除，剩余时间为 {remain}。', 'Your account is restricted. The ban ends on {end}; {remain} remaining.', 'アカウントは制限されています。{end} に解除され、残り {remain} です。', '계정이 제한되었습니다. {end}에 해제되며 남은 시간은 {remain}입니다.', 'Votre compte est limité. Fin le {end}, reste {remain}.', 'Ihr Konto ist eingeschränkt. Ende am {end}, verbleibend {remain}.', 'Tu cuenta está restringida. Termina el {end}; quedan {remain}.', 'Аккаунт ограничен. Разблокировка {end}, осталось {remain}.', 'Sua conta está restrita. Termina em {end}; restam {remain}.', 'حسابك مقيّد. ينتهي في {end}، المتبقي {remain}.'],
  banPermanent: ['您的账号已被永久限制使用 Meier 时刻。如有异议，请通过申诉渠道联系平台。', 'Your account is permanently restricted from Meier Time. Contact support to appeal.', 'アカウントは永久に制限されています。異議がある場合はお問い合わせください。', '계정이 영구적으로 제한되었습니다. 이의가 있으면 고객센터에 문의하세요.', 'Votre compte est limité définitivement. Contactez le support.', 'Ihr Konto ist dauerhaft eingeschränkt. Kontaktieren Sie den Support.', 'Tu cuenta está restringida de forma permanente. Contacta con soporte.', 'Аккаунт ограничен навсегда. Обратитесь в поддержку.', 'Sua conta está restrita permanentemente. Fale com o suporte.', 'حسابك مقيّد بشكل دائم. تواصل مع الدعم.'],
  banReason: ['封禁原因', 'Reason', '理由', '사유', 'Motif', 'Grund', 'Motivo', 'Причина', 'Motivo', 'السبب'],
  banStart: ['封禁开始时间', 'Ban start', '開始日時', '차단 시작', 'Début', 'Beginn', 'Inicio', 'Начало', 'Início', 'بداية الحظر'],
  banEnd: ['封禁结束时间', 'Ban end', '終了日時', '차단 종료', 'Fin', 'Ende', 'Fin', 'Окончание', 'Fim', 'نهاية الحظر'],
  banPermanentLabel: ['永久', 'Permanent', '永久', '영구', 'Permanent', 'Dauerhaft', 'Permanente', 'Навсегда', 'Permanente', 'دائم'],
  banNoticeHint: ['相关通知已发送到 Meier 时刻通知列表。', 'A related notice has been sent to your Meier Time notifications.', '関連する通知は Meier タイムの通知に送信されました。', '관련 알림이 Meier 타임 알림으로 전송되었습니다.', 'Une notification a été envoyée dans Meier Time.', 'Eine Mitteilung wurde an Meier Time gesendet.', 'Se envió un aviso a tus notificaciones.', 'Уведомление отправлено в Meier Time.', 'Um aviso foi enviado ao Meier Time.', 'تم إرسال إشعار إلى Meier Time.'],
  adminInviteTitle: ['管理员邀请码', 'Admin invite code', '管理者招待コード', '관리자 초대 코드', 'Code admin', 'Admin-Einladungscode', 'Código de administrador', 'Код администратора', 'Código de administrador', 'رمز دعوة المدير'],
  adminInviteHint: ['输入最高管理员邀请码后，验证将在服务器完成。', 'The code is verified on the server.', 'コードはサーバーで検証されます。', '코드는 서버에서 검증됩니다.', 'Le code est vérifié sur le serveur.', 'Der Code wird auf dem Server geprüft.', 'El código se verifica en el servidor.', 'Код проверяется на сервере.', 'O código é verificado no servidor.', 'يتم التحقق من الرمز على الخادم.'],
};

const DICT = {};
for (const code of CODES) DICT[code] = {};
for (const [key, row] of Object.entries(ROWS)) {
  CODES.forEach((code, index) => {
    DICT[code][key] = row[index] || row[0] || key;
  });
}

const STORAGE_KEY = 'meier.lang';

function detectLanguage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && CODES.includes(saved)) return saved;
  const list = navigator.languages?.length ? navigator.languages : [navigator.language || 'zh'];
  for (const item of list) {
    const base = String(item || '').toLowerCase().split('-')[0];
    if (CODES.includes(base)) return base;
  }
  return 'zh';
}

let current = detectLanguage();

function applyDocument() {
  try {
    document.documentElement.lang = current === 'zh' ? 'zh-CN' : current;
    document.documentElement.dir = RTL.has(current) ? 'rtl' : 'ltr';
    document.documentElement.dataset.rtl = RTL.has(current) ? '1' : '';
  } catch {
    /* 忽略 */
  }
}

applyDocument();

export function getLanguage() {
  return current;
}

export function isRtl() {
  return RTL.has(current);
}

export function setLanguage(code) {
  if (!CODES.includes(code) || code === current) return false;
  current = code;
  localStorage.setItem(STORAGE_KEY, code);
  applyDocument();
  window.dispatchEvent(new CustomEvent('meier:langchange', { detail: { language: code } }));
  return true;
}

/** 翻译：支持 {name} 占位符；缺失时回落到中文再回落到 key */
export function t(key, vars) {
  const value = DICT[current]?.[key] ?? DICT.zh?.[key] ?? key;
  if (!vars) return value;
  return String(value).replace(/\{(\w+)\}/g, (_, name) =>
    vars[name] === undefined || vars[name] === null ? '' : String(vars[name]),
  );
}
