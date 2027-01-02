/**
 * 轻量国际化：11 种语言（含繁体中文），零依赖。
 * 词典按“一行一种语言”组织，新增语言只需追加一列。
 */

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'fr', label: 'Français', native: 'Français' },
  { code: 'de', label: 'Deutsch', native: 'Deutsch' },
  { code: 'es', label: 'Español', native: 'Español' },
  { code: 'ru', label: 'Русский', native: 'Русский' },
  { code: 'pt', label: 'Português', native: 'Português' },
  { code: 'ar', label: 'العربية', native: 'العربية' },
  { code: 'zh', label: '简体中文', native: '简体中文' },
  { code: 'zh-Hant', label: '繁體中文', native: '繁體中文' },
  { code: 'ja', label: '日本語', native: '日本語' },
  { code: 'ko', label: '한국어', native: '한국어' },
];

const CODES = LANGUAGES.map((item) => item.code);
const RTL = new Set(['ar']);

/* 顺序：en fr de es ru pt ar zh zh-Hant ja ko */
const ROWS = {
  appName: ['Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat', 'Meier Chat'],
  cancel: ['Cancel', 'Annuler', 'Abbrechen', 'Cancelar', 'Отмена', 'Cancelar', 'إلغاء', '取消', '取消', 'キャンセル', '취소'],
  save: ['Save', 'Enregistrer', 'Speichern', 'Guardar', 'Сохранить', 'Salvar', 'حفظ', '保存', '保存', '保存', '저장'],
  saved: ['Saved', 'Enregistré', 'Gespeichert', 'Guardado', 'Сохранено', 'Salvo', 'تم الحفظ', '已保存', '已保存', '保存しました', '저장됨'],
  close: ['Close', 'Fermer', 'Schließen', 'Cerrar', 'Закрыть', 'Fechar', 'إغلاق', '关闭', '關閉', '閉じる', '닫기'],
  delete: ['Delete', 'Supprimer', 'Löschen', 'Eliminar', 'Удалить', 'Excluir', 'حذف', '删除', '刪除', '削除', '삭제'],
  confirm: ['Confirm', 'Confirmer', 'Bestätigen', 'Confirmar', 'Подтвердить', 'Confirmar', 'تأكيد', '确定', '確定', '確認', '확인'],
  retry: ['Retry', 'Réessayer', 'Erneut', 'Reintentar', 'Повторить', 'Tentar novamente', 'إعادة المحاولة', '重试', '重試', '再試行', '다시 시도'],
  loading: ['Loading…', 'Chargement…', 'Lädt…', 'Cargando…', 'Загрузка…', 'Carregando…', 'جارٍ التحميل…', '加载中…', '加載中…', '読み込み中…', '불러오는 중…'],
  me: ['Me', 'Moi', 'Ich', 'Yo', 'Я', 'Eu', 'أنا', '我', '我', '自分', '나'],
  user: ['User', 'Utilisateur', 'Benutzer', 'Usuario', 'Пользователь', 'Usuário', 'مستخدم', '用户', '用戶', 'ユーザー', '사용자'],
  follow: ['Follow', 'Suivre', 'Folgen', 'Seguir', 'Подписаться', 'Seguir', 'متابعة', '关注', '關注', 'フォロー', '팔로우'],
  following: ['Following', 'Suivi', 'Gefolgt', 'Siguiendo', 'Вы подписаны', 'Seguindo', 'متابَع', '已关注', '已關注', 'フォロー中', '팔로잉'],
  unfollow: ['Unfollow', 'Ne plus suivre', 'Entfolgen', 'Dejar de seguir', 'Отписаться', 'Deixar de seguir', 'إلغاء المتابعة', '取消关注', '取消關注', 'フォロー解除', '언팔로우'],
  send: ['Send', 'Envoyer', 'Senden', 'Enviar', 'Отправить', 'Enviar', 'إرسال', '发送', '發送', '送信', '보내기'],
  reply: ['Reply', 'Répondre', 'Antworten', 'Responder', 'Ответить', 'Responder', 'رد', '回复', '回復', '返信', '답글'],
  publish: ['Post', 'Publier', 'Posten', 'Publicar', 'Опубликовать', 'Publicar', 'نشر', '发布', '發布', '投稿', '게시'],
  uploading: ['Uploading', 'Envoi…', 'Hochladen', 'Subiendo', 'Загрузка', 'Enviando', 'جارٍ الرفع', '上传中', '上傳中', 'アップロード中', '업로드 중'],
  uploadFailed: ['Upload failed', 'Échec de l’envoi', 'Hochladen fehlgeschlagen', 'Error al subir', 'Ошибка загрузки', 'Falha no envio', 'فشل الرفع', '上传失败', '上傳失敗', 'アップロード失敗', '업로드 실패'],
  search: ['Search', 'Rechercher', 'Suchen', 'Buscar', 'Поиск', 'Pesquisar', 'بحث', '搜索', '搜索', '検索', '검색'],
  searchPlaceholder: ['Search posts, people or @names', 'Rechercher posts, personnes ou @noms', 'Posts, Personen oder @Namen suchen', 'Buscar publicaciones, personas o @nombres', 'Поиск постов, людей или @имён', 'Pesquisar posts, pessoas ou @nomes', 'ابحث عن منشورات أو أشخاص أو @أسماء', '搜索帖子、用户或 @名称', '搜索帖子、用戶或 @名稱', '投稿・ユーザー・@名前を検索', '게시물, 사용자, @이름 검색'],
  noResultTitle: ['Nothing found in Meier Time', 'Aucun résultat dans Meier Time', 'Nichts in Meier Time gefunden', 'No se encontró nada en Meier Time', 'В Meier Time ничего не найдено', 'Nada encontrado no Meier Time', 'لم يتم العثور على شيء في Meier Time', '没有在 Meier 时刻中找到相关内容', '沒有在 Meier 時刻中找到相關內容', 'Meier タイムで関連する内容が見つかりません', 'Meier 타임에서 관련 내용을 찾지 못했습니다'],
  noResultSub: ['Try another keyword', 'Essayez un autre mot-clé', 'Versuchen Sie ein anderes Stichwort', 'Prueba con otra palabra', 'Попробуйте другое слово', 'Tente outra palavra-chave', 'جرّب كلمة أخرى', '换个关键词试试', '換個關鍵詞試試', '別のキーワードを試してください', '다른 검색어를 시도해 보세요'],
  searchHint: ['Search posts, comments and people', 'Rechercher posts, commentaires et personnes', 'Posts, Kommentare und Personen suchen', 'Buscar publicaciones, comentarios y personas', 'Поиск постов, комментариев и людей', 'Pesquisar posts, comentários e pessoas', 'ابحث عن منشورات وتعليقات وأشخاص', '搜索帖子、评论和用户', '搜索帖子、評論和用戶', '投稿・コメント・ユーザーを検索', '게시물, 댓글, 사용자 검색'],
  searchLoading: ['Searching…', 'Recherche…', 'Suche…', 'Buscando…', 'Поиск…', 'Pesquisando…', 'جارٍ البحث…', '搜索中…', '搜索中…', '検索中…', '검색 중…'],
  language: ['Language', 'Langue', 'Sprache', 'Idioma', 'Язык', 'Idioma', 'اللغة', '语言', '語言', '言語', '언어'],
  languageChanged: ['Language changed', 'Langue modifiée', 'Sprache geändert', 'Idioma cambiado', 'Язык изменён', 'Idioma alterado', 'تم تغيير اللغة', '语言已切换', '語言已切換', '言語を切り替えました', '언어가 변경되었습니다'],
  settings: ['Settings', 'Paramètres', 'Einstellungen', 'Ajustes', 'Настройки', 'Configurações', 'الإعدادات', '设置', '設置', '設定', '설정'],
  account: ['Account', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب', '账号', '賬號', 'アカウント', '계정'],
  notifications: ['Notifications', 'Notifications', 'Mitteilungen', 'Notificaciones', 'Уведомления', 'Notificações', 'الإشعارات', '通知', '通知', '通知', '알림'],
  enabled: ['On', 'Activé', 'An', 'Activado', 'Вкл.', 'Ativado', 'مفعّل', '已开启', '已開啓', 'オン', '켜짐'],
  disabled: ['Off', 'Désactivé', 'Aus', 'Desactivado', 'Выкл.', 'Desativado', 'معطّل', '已关闭', '已關閉', 'オフ', '꺼짐'],
  notEnabled: ['Not enabled', 'Non activé', 'Nicht aktiviert', 'No activado', 'Не включено', 'Não ativado', 'غير مفعّل', '未开启', '未開啓', '未設定', '꺼짐'],
  unsupported: ['Unsupported', 'Non pris en charge', 'Nicht unterstützt', 'No compatible', 'Не поддерживается', 'Não suportado', 'غير مدعوم', '不支持', '不支持', '未対応', '지원 안 됨'],
  logout: ['Log out', 'Se déconnecter', 'Abmelden', 'Cerrar sesión', 'Выйти', 'Sair', 'تسجيل الخروج', '退出登录', '退出登錄', 'ログアウト', '로그아웃'],
  menu: ['Menu', 'Menu', 'Menü', 'Menú', 'Меню', 'Menu', 'القائمة', '菜单', '菜單', 'メニュー', '메뉴'],
  back: ['Back', 'Retour', 'Zurück', 'Volver', 'Назад', 'Voltar', 'رجوع', '返回', '返回', '戻る', '뒤로'],
  more: ['More', 'Plus', 'Mehr', 'Más', 'Ещё', 'Mais', 'المزيد', '更多', '更多', 'その他', '더 보기'],
  share: ['Share', 'Partager', 'Teilen', 'Compartir', 'Поделиться', 'Compartilhar', 'مشاركة', '分享', '分享', '共有', '공유'],
  copyLink: ['Copy link', 'Copier le lien', 'Link kopieren', 'Copiar enlace', 'Копировать ссылку', 'Copiar link', 'نسخ الرابط', '复制链接', '複製鏈接', 'リンクをコピー', '링크 복사'],
  linkCopied: ['Link copied', 'Lien copié', 'Link kopiert', 'Enlace copiado', 'Ссылка скопирована', 'Link copiado', 'تم نسخ الرابط', '链接已复制', '鏈接已複製', 'リンクをコピーしました', '링크가 복사되었습니다'],
  systemShare: ['System share', 'Partage système', 'System teilen', 'Compartir del sistema', 'Системный доступ', 'Compartilhamento do sistema', 'مشاركة النظام', '系统分享', '系統分享', 'システム共有', '시스템 공유'],
  shareUnsupported: ['System sharing is not supported on this device', 'Le partage système n’est pas disponible', 'Systemteilen wird nicht unterstützt', 'Este dispositivo no admite compartir del sistema', 'Системный доступ не поддерживается', 'Este dispositivo não suporta compartilhamento', 'المشاركة غير مدعومة على هذا الجهاز', '当前设备暂不支持系统分享', '當前設備暫不支持系統分享', 'この端末はシステム共有に対応していません', '이 기기에서는 시스템 공유를 지원하지 않습니다'],
  shareToFriend: ['Share with friends', 'Partager avec des amis', 'Mit Freunden teilen', 'Compartir con amigos', 'Поделиться с друзьями', 'Compartilhar com amigos', 'مشاركة مع الأصدقاء', '分享给好友', '分享給好友', '友達に共有', '친구에게 공유'],
  shareSent: ['Sent to friends', 'Envoyé aux amis', 'An Freunde gesendet', 'Enviado a amigos', 'Отправлено друзьям', 'Enviado aos amigos', 'تم الإرسال إلى الأصدقاء', '已发送给好友', '已發送給好友', '友達に送信しました', '친구에게 보냈습니다'],
  shareNoFriends: ['No friends to share with yet', 'Aucun ami disponible', 'Noch keine Freunde', 'Aún no hay amigos', 'Пока нет друзей', 'Ainda não há amigos', 'لا يوجد أصدقاء للمشاركة', '还没有可以分享的好友', '還沒有可以分享的好友', '共有できる友達がいません', '공유할 친구가 없습니다'],
  shareSelectHint: ['Select one or more friends', 'Sélectionnez un ou plusieurs amis', 'Einen oder mehrere Freunde wählen', 'Selecciona uno o varios amigos', 'Выберите одного или нескольких друзей', 'Selecione um ou mais amigos', 'اختر صديقًا واحدًا أو أكثر', '选择一个或多个好友', '選擇一個或多個好友', '1 人以上選択してください', '한 명 이상 선택하세요'],
  translate: ['Translate', 'Traduire', 'Übersetzen', 'Traducir', 'Перевести', 'Traduzir', 'ترجمة', '翻译', '翻譯', '翻訳', '번역'],
  showOriginal: ['Show original', 'Voir l’original', 'Original anzeigen', 'Ver original', 'Показать оригинал', 'Ver original', 'عرض الأصل', '查看原文', '查看原文', '原文を表示', '원문 보기'],
  hideTranslation: ['Hide translation', 'Masquer la traduction', 'Übersetzung ausblenden', 'Ocultar traducción', 'Скрыть перевод', 'Ocultar tradução', 'إخفاء الترجمة', '收起译文', '收起譯文', '訳文を隠す', '번역 숨기기'],
  translateFailed: ['Translation failed, please retry', 'Échec de la traduction', 'Übersetzung fehlgeschlagen', 'Error al traducir', 'Ошибка перевода', 'Falha na tradução', 'فشلت الترجمة', '翻译失败，请重试', '翻譯失敗，請重試', '翻訳に失敗しました。再試行してください', '번역에 실패했습니다. 다시 시도하세요'],
  voice: ['Voice', 'Vocal', 'Sprache', 'Voz', 'Голос', 'Voz', 'صوت', '语音', '語音', '音声', '음성'],
  holdToTalk: ['Hold to talk', 'Maintenir pour parler', 'Zum Sprechen halten', 'Mantén para hablar', 'Удерживайте для записи', 'Segure para falar', 'اضغط مع الاستمرار للتحدث', '按住说话', '按住說話', '押して話す', '길게 눌러 말하기'],
  tapToRecord: ['Tap to record', 'Appuyer pour enregistrer', 'Tippen zum Aufnehmen', 'Toca para grabar', 'Нажмите для записи', 'Toque para gravar', 'اضغط للتسجيل', '点击开始录音', '點擊開始錄音', 'タップして録音', '탭하여 녹음'],
  tapToSend: ['Tap to send', 'Appuyer pour envoyer', 'Tippen zum Senden', 'Toca para enviar', 'Нажмите для отправки', 'Toque para enviar', 'اضغط للإرسال', '点击结束并发送', '點擊結束並發送', 'タップして送信', '탭하여 전송'],
  releaseToSend: ['Release to send', 'Relâcher pour envoyer', 'Loslassen zum Senden', 'Suelta para enviar', 'Отпустите для отправки', 'Solte para enviar', 'أفلت للإرسال', '松开发送', '鬆開發送', '離して送信', '놓아서 전송'],
  slideUpCancel: ['Slide up to cancel', 'Glisser vers le haut pour annuler', 'Nach oben wischen zum Abbrechen', 'Desliza arriba para cancelar', 'Смахните вверх для отмены', 'Deslize para cima para cancelar', 'اسحب لأعلى للإلغاء', '上滑取消', '上滑取消', '上にスライドで取消', '위로 밀어 취소'],
  recording: ['Recording', 'Enregistrement', 'Aufnahme', 'Grabando', 'Запись', 'Gravando', 'جارٍ التسجيل', '录音中', '錄音中', '録音中', '녹음 중'],
  voicePermission: ['Allow microphone access and try again', 'Autorisez le microphone', 'Bitte Mikrofon erlauben', 'Permite el micrófono', 'Разрешите доступ к микрофону', 'Permita o microfone', 'اسمح باستخدام الميكروفون', '请允许使用麦克风后再试', '請允許使用麥克風后再試', 'マイクの使用を許可してください', '마이크 권한을 허용해 주세요'],
  voiceFailed: ['Recording failed, please retry', 'Échec de l’enregistrement', 'Aufnahme fehlgeschlagen', 'Error al grabar', 'Ошибка записи', 'Falha na gravação', 'فشل التسجيل', '录音失败，请重试', '錄音失敗，請重試', '録音に失敗しました', '녹음에 실패했습니다'],
  voicePlayFailed: ['Cannot play voice — check silent switch and volume', 'Lecture impossible — vérifiez le mode silencieux et le volume', 'Wiedergabe fehlgeschlagen — Stummschalter und Lautstärke prüfen', 'No se puede reproducir — revisa el silencio y el volumen', 'Не удаётся воспроизвести — проверьте беззвучный режим и громкость', 'Não foi possível reproduzir — verifique o silencioso e o volume', 'تعذر تشغيل الصوت — تحقق من الوضع الصامت ومستوى الصوت', '语音播放失败，请检查静音键和音量', '語音播放失敗，請檢查靜音鍵和音量', '音声を再生できません。サイレントスイッチと音量を確認してください', '음성을 재생할 수 없습니다. 무음 스위치와 볼륨을 확인하세요'],
  voiceNoText: ['No transcript for this voice message', 'Pas de transcription pour ce message vocal', 'Keine Transkription für diese Sprachnachricht', 'Esta nota de voz no tiene transcripción', 'Для этого голосового сообщения нет расшифровки', 'Esta mensagem de voz não tem transcrição', 'لا يوجد نص لهذه الرسالة الصوتية', '这条语音没有识别到文字', '這條語音沒有識別到文字', 'この音声には文字起こしがありません', '이 음성에는 변환된 텍스트가 없습니다'],
  asrLoading: ['Transcribing…', 'Transcription…', 'Wird transkribiert…', 'Transcribiendo…', 'Расшифровка…', 'Transcrevendo…', 'جارٍ التفريغ النصي…', '正在识别语音…', '正在識別語音…', '音声を文字起こし中…', '음성을 텍스트로 변환 중…'],
  asrEmpty: ['No speech recognized', 'Aucune parole reconnue', 'Keine Sprache erkannt', 'No se reconoció voz', 'Речь не распознана', 'Nenhuma fala reconhecida', 'لم يتم التعرف على كلام', '没有识别到说话内容', '沒有識別到說話內容', '話している内容が認識できませんでした', '말소리를 인식하지 못했습니다'],
  asrFailed: ['Transcription failed, try again later', 'Échec de la transcription, réessayez plus tard', 'Transkription fehlgeschlagen, später erneut versuchen', 'Error al transcribir, inténtalo más tarde', 'Не удалось расшифровать, попробуйте позже', 'Falha na transcrição, tente mais tarde', 'فشل التفريغ النصي، حاول لاحقًا', '语音识别失败，请稍后再试', '語音識別失敗，請稍後再試', '文字起こしに失敗しました。後でもう一度お試しください', '텍스트 변환에 실패했습니다. 나중에 다시 시도하세요'],
  voiceTooShort: ['Too short', 'Trop court', 'Zu kurz', 'Demasiado corto', 'Слишком коротко', 'Muito curto', 'قصير جدًا', '说话时间太短', '說話時間太短', '短すぎます', '너무 짧습니다'],
  voiceUnavailable: ['Microphone unavailable', 'Microphone indisponible', 'Mikrofon nicht verfügbar', 'Micrófono no disponible', 'Микрофон недоступен', 'Microfone indisponível', 'الميكروفون غير متاح', '麦克风不可用', '麥克風不可用', 'マイクが利用できません', '마이크를 사용할 수 없습니다'],
  play: ['Play', 'Lire', 'Abspielen', 'Reproducir', 'Воспроизвести', 'Reproduzir', 'تشغيل', '播放', '播放', '再生', '재생'],
  pause: ['Pause', 'Pause', 'Pause', 'Pausa', 'Пауза', 'Pausar', 'إيقاف مؤقت', '暂停', '暫停', '一時停止', '일시정지'],
  visPublic: ['Public', 'Public', 'Öffentlich', 'Público', 'Публично', 'Público', 'عام', '公开可见', '公開可見', '公開', '공개'],
  visFriends: ['Friends only', 'Amis uniquement', 'Nur Freunde', 'Solo amigos', 'Только друзья', 'Somente amigos', 'الأصدقاء فقط', '好友可见', '好友可見', '友達のみ', '친구만'],
  visPrivate: ['Private', 'Privé', 'Privat', 'Privado', 'Приватно', 'Privado', 'خاص', '私密', '私密', '非公開', '비공개'],
  visPublicDesc: ['Anyone can view and interact', 'Tout le monde peut voir et interagir', 'Alle können sehen und reagieren', 'Todos pueden ver e interactuar', 'Все могут видеть и реагировать', 'Todos podem ver e interagir', 'يمكن للجميع العرض والتفاعل', '所有用户都可以查看和互动', '所有用戶都可以查看和互動', '全員が閲覧・交流できます', '모든 사용자가 보고 상호작용할 수 있습니다'],
  visFriendsDesc: ['Only friends can view and interact', 'Seuls les amis peuvent voir', 'Nur Freunde können sehen', 'Solo los amigos pueden ver', 'Только друзья могут видеть', 'Somente amigos podem ver', 'الأصدقاء فقط يمكنهم العرض', '只有好友可以查看和互动', '只有好友可以查看和互動', '友達だけが閲覧・交流できます', '친구만 보고 상호작용할 수 있습니다'],
  visPrivateDesc: ['Only you can view', 'Vous seul pouvez voir', 'Nur Sie können sehen', 'Solo tú puedes ver', 'Видите только вы', 'Só você pode ver', 'أنت فقط يمكنك العرض', '只有自己可以查看', '只有自己可以查看', '自分のみ閲覧できます', '나만 볼 수 있습니다'],
  whoCanSee: ['Who can see this', 'Qui peut voir', 'Wer kann das sehen', 'Quién puede verlo', 'Кто может видеть', 'Quem pode ver', 'من يمكنه العرض', '谁可以看', '誰可以看', '誰が見られるか', '누가 볼 수 있나요'],
  postVisibilityFixed: ['Visibility cannot be changed after posting', 'La visibilité ne peut plus être modifiée', 'Sichtbarkeit ist danach fest', 'La visibilidad ya no se puede cambiar', 'Видимость нельзя изменить', 'A visibilidade não pode ser alterada', 'لا يمكن تغيير النطاق بعد النشر', '可见范围在发布后不可修改', '可見範圍在發布後不可修改', '公開範囲は投稿後に変更できません', '공개 범위는 게시 후 변경할 수 없습니다'],
  welcomeTitle: ['Welcome to Meier Chat', 'Bienvenue sur Meier Chat', 'Willkommen bei Meier Chat', 'Bienvenido a Meier Chat', 'Добро пожаловать в Meier Chat', 'Bem-vindo ao Meier Chat', 'مرحبًا بك في Meier Chat', '欢迎来到 Meier Chat', '歡迎來到 Meier Chat', 'Meier Chat へようこそ', 'Meier Chat에 오신 것을 환영합니다'],
  welcomeSub: ['Find your first friend on Meier Chat', 'Trouvez votre premier ami sur Meier Chat', 'Finde deinen ersten Freund', 'Encuentra a tu primer amigo', 'Найдите первого друга', 'Encontre seu primeiro amigo', 'اعثر على أول صديق لك', '在 Meier Chat 中寻找您的第一位好友', '在 Meier Chat 中尋找您的第一位好友', 'Meier Chat で最初の友達を見つけましょう', 'Meier Chat에서 첫 친구를 찾아보세요'],
  createGroup: ['New group', 'Nouveau groupe', 'Neue Gruppe', 'Nuevo grupo', 'Создать группу', 'Novo grupo', 'مجموعة جديدة', '创建群聊', '創建羣聊', 'グループ作成', '그룹 만들기'],
  space: ['Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier 时刻', 'Meier 時刻', 'Meier タイム', 'Meier 타임'],
  addFriend: ['Add friend', 'Ajouter un ami', 'Freund hinzufügen', 'Añadir amigo', 'Добавить друга', 'Adicionar amigo', 'إضافة صديق', '添加好友', '添加好友', '友達を追加', '친구 추가'],
  addFriendTitle: ['Add a new friend', 'Ajouter un nouvel ami', 'Neuen Freund hinzufügen', 'Añadir un nuevo amigo', 'Добавить нового друга', 'Adicionar novo amigo', 'إضافة صديق جديد', '添加新朋友', '添加新朋友', '新しい友達を追加', '새 친구 추가'],
  myId: ['My ID', 'Mon ID', 'Meine ID', 'Mi ID', 'Мой ID', 'Meu ID', 'معرّفي', '我的 ID', '我的 ID', 'マイ ID', '내 ID'],
  friendId: ['Friend ID', 'ID de l’ami', 'Freund-ID', 'ID del amigo', 'ID друга', 'ID do amigo', 'معرّف الصديق', '好友 ID', '好友 ID', '友達 ID', '친구 ID'],
  alreadyFriend: ['Already friends', 'Déjà amis', 'Bereits Freunde', 'Ya son amigos', 'Уже друзья', 'Já são amigos', 'أصدقاء بالفعل', '已是好友', '已是好友', 'すでに友達', '이미 친구'],
  addFriendAction: ['Add', 'Ajouter', 'Hinzufügen', 'Añadir', 'Добавить', 'Adicionar', 'إضافة', '加好友', '加好友', '追加', '추가'],
  requestSent: ['Friend request sent', 'Demande envoyée', 'Freundschaftsanfrage gesendet', 'Solicitud enviada', 'Запрос отправлен', 'Solicitação enviada', 'تم إرسال طلب الصداقة', '好友申请已发送', '好友申請已發送', '友達申請を送信しました', '친구 요청을 보냈습니다'],
  requestPending: ['Waiting for approval', 'En attente de validation', 'Wartet auf Bestätigung', 'Esperando confirmación', 'Ожидает подтверждения', 'Aguardando confirmação', 'بانتظار الموافقة', '等待对方验证', '等待對方驗證', '相手の承認待ち', '상대방 확인 대기 중'],
  requestIncomingHint: ['They already sent you a request — accept it in Friend requests', 'Cette personne vous a déjà envoyé une demande', 'Diese Person hat dir bereits eine Anfrage gesendet', 'Ya te envió una solicitud', 'Вам уже отправили запрос', 'Já enviou uma solicitação', 'أرسل لك طلبًا بالفعل', '对方已向你发送申请，请到好友申请中接受', '對方已向你發送申請，請到好友申請中接受', '相手から申請が届いています。友達申請で承認してください', '상대가 보낸 요청이 있습니다. 친구 요청에서 수락하세요'],
  accept: ['Accept', 'Accepter', 'Annehmen', 'Aceptar', 'Принять', 'Aceitar', 'قبول', '接受', '接受', '承認', '수락'],
  reject: ['Reject', 'Refuser', 'Ablehnen', 'Rechazar', 'Отклонить', 'Recusar', 'رفض', '拒绝', '拒絕', '拒否', '거절'],
  cancelRequest: ['Cancel request', 'Annuler la demande', 'Anfrage abbrechen', 'Cancelar solicitud', 'Отменить запрос', 'Cancelar solicitação', 'إلغاء الطلب', '取消申请', '取消申請', '申請を取消', '요청 취소'],
  friendRequests: ['Friend requests', 'Demandes d’amis', 'Freundschaftsanfragen', 'Solicitudes de amistad', 'Запросы в друзья', 'Solicitações de amizade', 'طلبات الصداقة', '好友申请', '好友申請', '友達申請', '친구 요청'],
  incoming: ['Received', 'Reçues', 'Erhalten', 'Recibidas', 'Полученные', 'Recebidas', 'الواردة', '收到的申请', '收到的申請', '届いた申請', '받은 요청'],
  outgoing: ['Sent', 'Envoyées', 'Gesendet', 'Enviadas', 'Отправленные', 'Enviadas', 'المرسلة', '我发出的申请', '我發出的申請', '送った申請', '보낸 요청'],
  noRequests: ['No friend requests yet', 'Aucune demande', 'Keine Anfragen', 'No hay solicitudes', 'Запросов нет', 'Nenhuma solicitação', 'لا توجد طلبات', '暂时没有好友申请', '暫時沒有好友申請', '友達申請はありません', '친구 요청이 없습니다'],
  requestAccepted: ['Friend request accepted', 'Demande acceptée', 'Anfrage angenommen', 'Solicitud aceptada', 'Запрос принят', 'Solicitação aceita', 'تم قبول الطلب', '已接受好友申请', '已接受好友申請', '友達申請を承認しました', '친구 요청을 수락했습니다'],
  requestRejected: ['Friend request rejected', 'Demande refusée', 'Anfrage abgelehnt', 'Solicitud rechazada', 'Запрос отклонён', 'Solicitação recusada', 'تم رفض الطلب', '已拒绝好友申请', '已拒絕好友申請', '友達申請を拒否しました', '친구 요청을 거절했습니다'],
  requestCancelled: ['Friend request cancelled', 'Demande annulée', 'Anfrage abgebrochen', 'Solicitud cancelada', 'Запрос отменён', 'Solicitação cancelada', 'تم إلغاء الطلب', '已取消好友申请', '已取消好友申請', '友達申請を取り消しました', '친구 요청을 취소했습니다'],
  noFriends: ['No friends yet', 'Pas encore d’amis', 'Noch keine Freunde', 'Aún no hay amigos', 'Пока нет друзей', 'Ainda não há amigos', 'لا يوجد أصدقاء بعد', '还没有好友', '還沒有好友', 'まだ友達がいません', '아직 친구가 없습니다'],
  noChats: ['No messages yet', 'Aucun message', 'Keine Nachrichten', 'Sin mensajes', 'Сообщений нет', 'Nenhuma mensagem', 'لا توجد رسائل', '还没有消息', '還沒有消息', 'メッセージはありません', '메시지가 없습니다'],
  messagePlaceholder: ['Message', 'Message', 'Nachricht', 'Mensaje', 'Сообщение', 'Mensagem', 'رسالة', '消息', '消息', 'メッセージ', '메시지'],
  online: ['Online', 'En ligne', 'Online', 'En línea', 'В сети', 'Online', 'متصل', '在线', '在線', 'オンライン', '온라인'],
  offline: ['Offline', 'Hors ligne', 'Offline', 'Desconectado', 'Не в сети', 'Offline', 'غير متصل', '离线', '離線', 'オフライン', '오프라인'],
  noMessages: ['No messages yet', 'Aucun message', 'Noch keine Nachrichten', 'Aún no hay mensajes', 'Сообщений пока нет', 'Ainda não há mensagens', 'لا توجد رسائل بعد', '还没有消息', '還沒有消息', 'まだメッセージがありません', '아직 메시지가 없습니다'],
  today: ['Today', 'Aujourd’hui', 'Heute', 'Hoy', 'Сегодня', 'Hoje', 'اليوم', '今天', '今天', '今日', '오늘'],
  justNow: ['now', 'à l’instant', 'gerade', 'ahora', 'только что', 'agora', 'الآن', '刚刚', '剛剛', 'たった今', '방금'],
  yesterday: ['Yesterday', 'Hier', 'Gestern', 'Ayer', 'Вчера', 'Ontem', 'أمس', '昨天', '昨天', '昨日', '어제'],
  voicePreview: ['[Voice]', '[Vocal]', '[Sprache]', '[Voz]', '[Голос]', '[Voz]', '[صوت]', '[语音]', '[語音]', '[音声]', '[음성]'],
  imagePreview: ['[Image]', '[Image]', '[Bild]', '[Imagen]', '[Изображение]', '[Imagem]', '[صورة]', '[图片]', '[圖片]', '[画像]', '[사진]'],
  filePreview: ['[File]', '[Fichier]', '[Datei]', '[Archivo]', '[Файл]', '[Arquivo]', '[ملف]', '[文件]', '[文件]', '[ファイル]', '[파일]'],
  stickerPreview: ['[Sticker]', '[Sticker]', '[Sticker]', '[Sticker]', '[Стикер]', '[Figurinha]', '[ملصق]', '[大表情]', '[大表情]', '[スタンプ]', '[스티커]'],
  postPreview: ['[Shared post]', '[Post partagé]', '[Beitrag geteilt]', '[Publicación compartida]', '[Пост опубликован]', '[Post compartilhado]', '[منشور مشترك]', '[分享了动态]', '[分享了動態]', '[投稿を共有]', '[게시물 공유]'],
  sharedPost: ['Shared a post', 'A partagé un post', 'Hat einen Beitrag geteilt', 'Compartió una publicación', 'Поделился постом', 'Compartilhou um post', 'شارك منشورًا', '分享了动态', '分享了動態', '投稿を共有しました', '게시물을 공유했습니다'],
  noPermissionPost: ['You do not have permission to view this post', 'Vous n’avez pas la permission', 'Keine Berechtigung', 'No tienes permiso', 'Нет доступа', 'Sem permissão', 'لا تملك صلاحية العرض', '暂无权限查看该动态', '暫無權限查看該動態', 'この投稿を見る権限がありません', '이 게시물을 볼 권한이 없습니다'],
  members: ['Members', 'Membres', 'Mitglieder', 'Miembros', 'Участники', 'Membros', 'الأعضاء', '成员', '成員', 'メンバー', '멤버'],
  groupInfo: ['Group info', 'Infos du groupe', 'Gruppeninfo', 'Info del grupo', 'О группе', 'Info do grupo', 'معلومات المجموعة', '群信息', '羣信息', 'グループ情報', '그룹 정보'],
  inviteMembers: ['Invite members', 'Inviter des membres', 'Mitglieder einladen', 'Invitar miembros', 'Пригласить участников', 'Convidar membros', 'دعوة أعضاء', '邀请成员', '邀請成員', 'メンバーを招待', '멤버 초대'],
  leaveGroup: ['Leave group', 'Quitter le groupe', 'Gruppe verlassen', 'Salir del grupo', 'Покинуть группу', 'Sair do grupo', 'مغادرة المجموعة', '退出群聊', '退出羣聊', 'グループを退出', '그룹 나가기'],
  leaveGroupConfirm: ['You will be removed and cannot read new messages', 'Vous ne pourrez plus lire les messages', 'Du kannst keine Nachrichten mehr lesen', 'Ya no podrás leer los mensajes', 'Вы больше не сможете читать сообщения', 'Você não poderá mais ler as mensagens', 'لن تتمكن من قراءة الرسائل بعد الآن', '退出后将从群聊中移除，无法继续查看群消息', '退出後將從羣聊中移除，無法繼續查看羣消息', '退出するとメッセージを閲覧できなくなります', '나가면 새 메시지를 볼 수 없습니다'],
  leftGroup: ['Left the group', 'Groupe quitté', 'Gruppe verlassen', 'Saliste del grupo', 'Вы покинули группу', 'Você saiu do grupo', 'غادرت المجموعة', '已退出群聊', '已退出羣聊', 'グループを退出しました', '그룹에서 나갔습니다'],
  noInviteFriends: ['No friends available to invite', 'Aucun ami à inviter', 'Keine Freunde zum Einladen', 'No hay amigos para invitar', 'Некого пригласить', 'Nenhum amigo para convidar', 'لا يوجد أصدقاء لدعوتهم', '没有可以邀请的好友', '沒有可以邀請的好友', '招待できる友達がいません', '초대할 친구가 없습니다'],
  invitedMembers: ['Members invited', 'Membres invités', 'Mitglieder eingeladen', 'Miembros invitados', 'Участники приглашены', 'Membros convidados', 'تمت دعوة الأعضاء', '已邀请成员', '已邀請成員', 'メンバーを招待しました', '멤버를 초대했습니다'],
  viewProfile: ['View profile', 'Voir le profil', 'Profil ansehen', 'Ver perfil', 'Открыть профиль', 'Ver perfil', 'عرض الملف', '查看主页', '查看主頁', 'プロフィールを見る', '프로필 보기'],
  taMeier: ['Their Meier Time', 'Son Meier Time', 'Deren Meier Time', 'Su Meier Time', 'Их Meier Time', 'O Meier Time dele', 'Meier Time الخاص به', 'Ta 的 Meier 时刻', 'Ta 的 Meier 時刻', '相手の Meier タイム', '상대의 Meier 타임'],
  deleteFriend: ['Remove friend', 'Supprimer l’ami', 'Freund entfernen', 'Eliminar amigo', 'Удалить друга', 'Remover amigo', 'إزالة صديق', '删除好友', '刪除好友', '友達を削除', '친구 삭제'],
  startDate: ['Start date', 'Date de début', 'Startdatum', 'Fecha de inicio', 'Дата начала', 'Data de início', 'تاريخ البداية', '开始日期', '開始日期', '開始日', '시작일'],
  meierSection: ['Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier Time', 'Meier 时刻', 'Meier 時刻', 'Meier タイム', 'Meier 타임'],
  meierNickname: ['Meier Time nickname', 'Pseudo Meier Time', 'Meier-Time-Name', 'Nombre en Meier Time', 'Ник в Meier Time', 'Nome no Meier Time', 'اسم Meier Time', 'Meier 时刻昵称', 'Meier 時刻暱稱', 'Meier タイムの名前', 'Meier 타임 닉네임'],
  meierNicknameUnset: ['Not set', 'Non défini', 'Nicht festgelegt', 'Sin definir', 'Не задан', 'Não definido', 'غير محدد', '未设置', '未設置', '未設定', '설정 안 됨'],
  setNow: ['Set now', 'Définir', 'Festlegen', 'Definir', 'Настроить', 'Definir', 'تعيين', '去设置', '去設置', '設定する', '설정하기'],
  meierNicknameHint: ['Only used in Meier Time, not for account search', 'Uniquement pour Meier Time', 'Nur für Meier Time', 'Solo para Meier Time', 'Только для Meier Time', 'Somente para o Meier Time', 'لـ Meier Time فقط', '只用于 Meier 时刻，不影响账号昵称和账号搜索', '只用於 Meier 時刻，不影響賬號暱稱和賬號搜索', 'Meier タイム専用です', 'Meier 타임에서만 사용됩니다'],
  editHandle: ['@name', '@nom', '@Name', '@nombre', '@имя', '@nome', '@الاسم', '@名称', '@名稱', '@名前', '@이름'],
  follows: ['Following', 'Abonnements', 'Gefolgt', 'Siguiendo', 'Подписки', 'Seguindo', 'المتابعات', '关注', '關注', 'フォロー', '팔로우'],
  reposts: ['Reposts', 'Reposts', 'Reposts', 'Reposteos', 'Репосты', 'Reposts', 'إعادة النشر', '转发', '轉發', 'リポスト', '리포스트'],
  repostedBy: ['Reposted {name}', 'A reposté {name}', 'Hat {name} repostet', 'Reposteó a {name}', 'Репост {name}', 'Repostou {name}', 'أعاد نشر {name}', '转发了 {name} 的动态', '轉發了 {name} 的動態', '{name} の投稿をリポスト', '{name}의 게시물을 리포스트했습니다'],
  noReposts: ['No reposts yet', 'Aucun repost', 'Noch keine Reposts', 'Aún no hay reposteos', 'Репостов пока нет', 'Ainda não há reposts', 'لا توجد إعادة نشر بعد', '还没有转发过帖子', '還沒有轉發過帖子', 'まだリポストがありません', '아직 리포스트가 없습니다'],
  noFollows: ['Not following anyone yet', 'Aucun abonnement', 'Noch niemandem gefolgt', 'Aún no sigues a nadie', 'Вы пока ни на кого не подписаны', 'Ainda não segue ninguém', 'لا تتابع أحدًا بعد', '还没有关注的用户', '還沒有關注的用戶', 'まだ誰もフォローしていません', '아직 팔로우한 사용자가 없습니다'],
  composerPlaceholder: ['See the world through Meier Time', 'Voir le monde via Meier Time', 'Die Welt mit Meier Time sehen', 'Ve el mundo con Meier Time', 'Смотрите мир в Meier Time', 'Veja o mundo no Meier Time', 'شاهد العالم عبر Meier Time', '通过 Meier 时刻看见世界', '通過 Meier 時刻看見世界', 'Meier タイムで世界を見よう', 'Meier 타임으로 세상을 보세요'],
  emptyFeed: ['No posts yet', 'Aucun post', 'Noch keine Beiträge', 'Aún no hay publicaciones', 'Постов пока нет', 'Ainda não há posts', 'لا توجد منشورات بعد', '还没有动态', '還沒有動態', 'まだ投稿がありません', '아직 게시물이 없습니다'],
  emptyFeedSub: ['Post something with an image or file', 'Publiez avec une image ou un fichier', 'Poste mit Bild oder Datei', 'Publica con una imagen o archivo', 'Опубликуйте с изображением или файлом', 'Publique com imagem ou arquivo', 'انشر مع صورة أو ملف', '发一条，配张图片或文件', '發一條，配張圖片或文件', '画像やファイルを添えて投稿しましょう', '사진이나 파일과 함께 게시해 보세요'],
  noPosts: ['No Meier Time posts yet', 'Aucun post Meier Time', 'Noch keine Meier-Time-Beiträge', 'Aún no hay posts de Meier Time', 'Постов в Meier Time нет', 'Ainda não há posts no Meier Time', 'لا توجد منشورات Meier Time بعد', '还没有发过 Meier 时刻', '還沒有發過 Meier 時刻', 'まだ Meier タイムの投稿がありません', '아직 Meier 타임 게시물이 없습니다'],
  noPostsBy: ['{name} has no Meier Time posts yet', '{name} n’a encore aucun post', '{name} hat noch keine Beiträge', '{name} aún no tiene publicaciones', 'У {name} пока нет постов', '{name} ainda não tem posts', 'لا توجد منشورات لـ {name} بعد', '{name} 还没有发过 Meier 时刻', '{name} 還沒有發過 Meier 時刻', '{name} はまだ Meier タイムの投稿がありません', '{name}님은 아직 Meier 타임 게시물이 없습니다'],
  deletePost: ['Delete post', 'Supprimer le post', 'Beitrag löschen', 'Eliminar publicación', 'Удалить пост', 'Excluir post', 'حذف المنشور', '删除动态', '刪除動態', '投稿を削除', '게시물 삭제'],
  deleteComment: ['Delete comment', 'Supprimer le commentaire', 'Kommentar löschen', 'Eliminar comentario', 'Удалить комментарий', 'Excluir comentário', 'حذف التعليق', '删除评论', '刪除評論', 'コメントを削除', '댓글 삭제'],
  deleteCommentConfirm: ['Delete this comment?', 'Supprimer ce commentaire ?', 'Diesen Kommentar löschen?', '¿Eliminar este comentario?', 'Удалить этот комментарий?', 'Excluir este comentário?', 'حذف هذا التعليق؟', '删除这条评论？', '刪除這條評論？', 'このコメントを削除しますか？', '이 댓글을 삭제할까요?'],
  deletePostConfirm: ['Delete this post?', 'Supprimer ce post ?', 'Diesen Beitrag löschen?', '¿Eliminar esta publicación?', 'Удалить этот пост?', 'Excluir este post?', 'حذف هذا المنشور؟', '删除这条动态？', '刪除這條動態？', 'この投稿を削除しますか？', '이 게시물을 삭제할까요?'],
  viewDetail: ['View post', 'Voir le post', 'Beitrag ansehen', 'Ver publicación', 'Открыть пост', 'Ver post', 'عرض المنشور', '查看详情', '查看詳情', '詳細を見る', '자세히 보기'],
  expand: ['Show more', 'Voir plus', 'Mehr anzeigen', 'Ver más', 'Показать полностью', 'Ver mais', 'عرض المزيد', '展开全文', '展開全文', '全文を表示', '더 보기'],
  collapse: ['Show less', 'Voir moins', 'Weniger anzeigen', 'Ver menos', 'Свернуть', 'Ver menos', 'عرض أقل', '收起', '收起', '閉じる', '접기'],
  commentsCount: ['replies', 'réponses', 'Antworten', 'respuestas', 'ответов', 'respostas', 'ردود', '条回复', '條回復', '件の返信', '개의 답글'],
  likesCount: ['likes', 'mentions J’aime', 'Gefällt mir', 'me gusta', 'лайков', 'curtidas', 'إعجابات', '次赞', '次贊', '件のいいね', '개의 좋아요'],
  repostsCount: ['reposts', 'reposts', 'Reposts', 'reposts', 'репостов', 'reposts', 'إعادة نشر', '次转发', '次轉發', '件のリポスト', '개의 리포스트'],
  replyPlaceholder: ['Reply…', 'Répondre…', 'Antworten…', 'Responder…', 'Ответить…', 'Responder…', 'رد…', '回复…', '回復…', '返信…', '답글…'],
  replyTo: ['Replying to', 'En réponse à', 'Antwort an', 'Respondiendo a', 'Ответ', 'Respondendo a', 'ردًا على', '回复', '回復', '返信先', '답글 대상'],
  notificationsEmpty: ['No notifications yet', 'Aucune notification', 'Keine Mitteilungen', 'No hay notificaciones', 'Уведомлений нет', 'Nenhuma notificação', 'لا توجد إشعارات', '暂时没有新通知', '暫時沒有新通知', '新しい通知はありません', '새 알림이 없습니다'],
  readAll: ['Mark all read', 'Tout marquer lu', 'Alle gelesen', 'Marcar todo leído', 'Прочитать все', 'Marcar tudo como lido', 'تحديد الكل كمقروء', '全部已读', '全部已讀', 'すべて既読', '모두 읽음'],
  loginTo: ['Sign in to', 'Connexion à', 'Anmelden bei', 'Iniciar sesión en', 'Войти в', 'Entrar em', 'تسجيل الدخول إلى', '登录到', '登錄到', 'ログイン', '로그인'],
  register: ['Sign up', 'S’inscrire', 'Registrieren', 'Registrarse', 'Регистрация', 'Cadastrar', 'إنشاء حساب', '注册', '註冊', '登録', '가입'],
  loginSub: ['Meet friends on Meier Chat', 'Retrouvez vos amis sur Meier Chat', 'Triff Freunde auf Meier Chat', 'Encuentra amigos en Meier Chat', 'Встречайте друзей в Meier Chat', 'Encontre amigos no Meier Chat', 'التقِ بأصدقائك على Meier Chat', '在 Meier Chat 中会见朋友', '在 Meier Chat 中會見朋友', 'Meier Chat で友達に会おう', 'Meier Chat에서 친구를 만나세요'],
  registerSub: ['Welcome to the world of Meier Chat', 'Bienvenue dans Meier Chat', 'Willkommen in der Welt von Meier Chat', 'Bienvenido al mundo de Meier Chat', 'Добро пожаловать в мир Meier Chat', 'Bem-vindo ao mundo do Meier Chat', 'مرحبًا بك في عالم Meier Chat', '欢迎加入 Meier Chat 世界', '歡迎加入 Meier Chat 世界', 'Meier Chat の世界へようこそ', 'Meier Chat 세계에 오신 것을 환영합니다'],
  login: ['Sign in', 'Se connecter', 'Anmelden', 'Entrar', 'Войти', 'Entrar', 'تسجيل الدخول', '登录', '登錄', 'ログイン', '로그인'],
  registerEnter: ['Sign up & enter', 'S’inscrire et entrer', 'Registrieren & starten', 'Registrarse y entrar', 'Зарегистрироваться', 'Cadastrar e entrar', 'إنشاء حساب ودخول', '注册并进入', '註冊並進入', '登録して開始', '가입하고 시작'],
  accountLabel: ['Account', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب', '账号', '賬號', 'アカウント', '계정'],
  passwordLabel: ['Password', 'Mot de passe', 'Passwort', 'Contraseña', 'Пароль', 'Senha', 'كلمة المرور', '密码', '密碼', 'パスワード', '비밀번호'],
  noAccount: ['No Meier Chat account?', 'Pas de compte Meier Chat ?', 'Kein Meier-Chat-Konto?', '¿No tienes cuenta?', 'Нет аккаунта Meier Chat?', 'Não tem conta?', 'ليس لديك حساب؟', '没有 Meier Chat 账号？', '沒有 Meier Chat 賬號？', 'Meier Chat アカウントをお持ちでない方', 'Meier Chat 계정이 없나요?'],
  registerNow: ['Sign up now', 'S’inscrire maintenant', 'Jetzt registrieren', 'Regístrate ahora', 'Зарегистрироваться сейчас', 'Cadastre-se agora', 'سجّل الآن', '立即注册', '立即註冊', '今すぐ登録', '지금 가입'],
  haveAccount: ['I have a Meier Chat account', 'J’ai un compte Meier Chat', 'Ich habe ein Meier-Chat-Konto', 'Tengo una cuenta de Meier Chat', 'У меня есть аккаунт Meier Chat', 'Tenho uma conta Meier Chat', 'لدي حساب Meier Chat', '我有 Meier Chat 账户', '我有 Meier Chat 賬戶', 'Meier Chat アカウントを持っています', 'Meier Chat 계정이 있습니다'],
  inviteCode: ['Enter invite code', 'Code d’invitation', 'Einladungscode', 'Código de invitación', 'Код приглашения', 'Código de convite', 'رمز الدعوة', '输入邀请码', '輸入邀請碼', '招待コードを入力', '초대 코드 입력'],
  personalizeTitle: ['Personalize your Meier Chat', 'Personnalisez Meier Chat', 'Meier Chat personalisieren', 'Personaliza tu Meier Chat', 'Настройте Meier Chat', 'Personalize seu Meier Chat', 'خصّص Meier Chat', '个性化您的 Meier Chat', '個性化您的 Meier Chat', 'Meier Chat をカスタマイズ', 'Meier Chat 꾸미기'],
  clickAvatar: ['Tap to choose an avatar', 'Touchez pour choisir', 'Tippen für Avatar', 'Toca para elegir avatar', 'Нажмите для выбора', 'Toque para escolher', 'اضغط لاختيار صورة', '点击选择头像', '點擊選擇頭像', 'タップしてアバターを選択', '눌러서 아바타 선택'],
  nickname: ['Nickname', 'Pseudo', 'Spitzname', 'Apodo', 'Никнейм', 'Apelido', 'الاسم', '昵称', '暱稱', 'ニックネーム', '닉네임'],
  enterMeier: ['Enter Meier Chat', 'Entrer dans Meier Chat', 'Meier Chat betreten', 'Entrar en Meier Chat', 'Войти в Meier Chat', 'Entrar no Meier Chat', 'دخول Meier Chat', '进入 Meier Chat', '進入 Meier Chat', 'Meier Chat に入る', 'Meier Chat 시작'],
  welcomeMeier: ['Welcome to Meier Chat', 'Bienvenue sur Meier Chat', 'Willkommen bei Meier Chat', 'Bienvenido a Meier Chat', 'Добро пожаловать в Meier Chat', 'Bem-vindo ao Meier Chat', 'مرحبًا بك في Meier Chat', '欢迎来到 Meier Chat', '歡迎來到 Meier Chat', 'Meier Chat へようこそ', 'Meier Chat에 오신 것을 환영합니다'],
  personalization: ['Appearance', 'Apparence', 'Darstellung', 'Apariencia', 'Оформление', 'Aparência', 'المظهر', '个性化', '個性化', '外観', '테마'],
  themeSystem: ['System', 'Système', 'System', 'Sistema', 'Системная', 'Sistema', 'النظام', '跟随系统', '跟隨系統', 'システム', '시스템'],
  themeLight: ['Light', 'Clair', 'Hell', 'Claro', 'Светлая', 'Claro', 'فاتح', '浅色', '淺色', 'ライト', '라이트'],
  themeDark: ['Dark', 'Sombre', 'Dunkel', 'Oscuro', 'Тёмная', 'Escuro', 'داكن', '深色', '深色', 'ダーク', '다크'],
  themeHint: ['Choose the app appearance; System follows your device', 'Choisissez l’apparence de l’application', 'Wähle das Erscheinungsbild', 'Elige la apariencia', 'Выберите оформление', 'Escolha a aparência', 'اختر مظهر التطبيق', '选择应用的外观，跟随系统会随手机的深浅色切换', '選擇應用的外觀，跟隨系統會隨手機的深淺色切換', '外観を選択します', '앱 테마를 선택하세요'],
  selected: ['Selected', 'Sélectionné', 'Ausgewählt', 'Seleccionado', 'Выбрано', 'Selecionado', 'محدد', '已选', '已選', '選択中', '선택됨'],
  addedHome: ['Added to home screen', 'Ajouté à l’écran d’accueil', 'Zum Startbildschirm hinzugefügt', 'Añadido a inicio', 'Добавлено на главный экран', 'Adicionado à tela inicial', 'تمت الإضافة إلى الشاشة', '已添加到桌面', '已添加到桌面', 'ホーム画面に追加しました', '홈 화면에 추가되었습니다'],
  installHint: ['Tap the install icon in the address bar to add it', 'Touchez l’icône d’installation', 'Tippe auf das Installationssymbol', 'Toca el icono de instalación', 'Нажмите значок установки', 'Toque no ícone de instalação', 'اضغط على أيقونة التثبيت', '点地址栏右侧的安装图标，即可添加到桌面', '點地址欄右側的安裝圖標，即可添加到桌面', 'アドレスバーのインストールアイコンをタップ', '주소창의 설치 아이콘을 누르세요'],
  gotIt: ['Got it', 'Compris', 'Verstanden', 'Entendido', 'Понятно', 'Entendi', 'فهمت', '知道了', '知道了', '了解', '확인'],
  addToHome: ['Add to home', 'Ajouter à l’écran', 'Zum Startbildschirm', 'Añadir a inicio', 'На главный экран', 'Adicionar à tela', 'إضافة إلى الشاشة', '添加到桌面', '添加到桌面', 'ホーム画面に追加', '홈 화면에 추가'],
  nicknameRow: ['Nickname', 'Pseudo', 'Spitzname', 'Apodo', 'Никнейм', 'Apelido', 'الاسم', '昵称', '暱稱', 'ニックネーム', '닉네임'],
  accountSection: ['Account', 'Compte', 'Konto', 'Cuenta', 'Аккаунт', 'Conta', 'الحساب', '账号', '賬號', 'アカウント', '계정'],
  settingsSection: ['Settings', 'Paramètres', 'Einstellungen', 'Ajustes', 'Настройки', 'Configurações', 'الإعدادات', '设置', '設置', '設定', '설정'],
  groupNameLabel: ['Group name', 'Nom du groupe', 'Gruppenname', 'Nombre del grupo', 'Название группы', 'Nome do grupo', 'اسم المجموعة', '群聊名称', '羣聊名稱', 'グループ名', '그룹 이름'],
  selectMembers: ['Select members', 'Choisir des membres', 'Mitglieder wählen', 'Elegir miembros', 'Выбрать участников', 'Selecionar membros', 'اختيار الأعضاء', '选择成员', '選擇成員', 'メンバーを選択', '멤버 선택'],
  createGroupAction: ['Create group', 'Créer le groupe', 'Gruppe erstellen', 'Crear grupo', 'Создать группу', 'Criar grupo', 'إنشاء مجموعة', '创建群聊', '創建羣聊', 'グループを作成', '그룹 만들기'],
  noFriendsInvite: ['No friends yet — add some first', 'Ajoutez d’abord des amis', 'Füge zuerst Freunde hinzu', 'Primero añade amigos', 'Сначала добавьте друзей', 'Adicione amigos primeiro', 'أضف أصدقاء أولًا', '还没有好友，先去添加好友吧', '還沒有好友，先去添加好友吧', '友達がいません。先に追加してください', '친구가 없습니다. 먼저 추가하세요'],
  changeGroupAvatar: ['Tap the circle to choose a group avatar', 'Touchez le cercle', 'Kreis antippen', 'Toca el círculo', 'Нажмите на круг', 'Toque no círculo', 'اضغط الدائرة', '点击圆形区域选择群头像', '點擊圓形區域選擇羣頭像', '円をタップして画像を選択', '원을 눌러 그룹 사진 선택'],
  groupCreated: ['Group created', 'Groupe créé', 'Gruppe erstellt', 'Grupo creado', 'Группа создана', 'Grupo criado', 'تم إنشاء المجموعة', '群聊已创建', '羣聊已創建', 'グループを作成しました', '그룹이 생성되었습니다'],
  groupUpdated: ['Group updated', 'Groupe mis à jour', 'Gruppe aktualisiert', 'Grupo actualizado', 'Группа обновлена', 'Grupo atualizado', 'تم تحديث المجموعة', '群资料已更新', '羣資料已更新', 'グループ情報を更新しました', '그룹 정보가 업데이트되었습니다'],
  groupOnlyOwner: ['Only the owner can edit group info', 'Seul le propriétaire peut modifier', 'Nur der Besitzer kann bearbeiten', 'Solo el propietario puede editar', 'Изменять может только владелец', 'Somente o dono pode editar', 'المالك فقط يمكنه التعديل', '只有群主可以修改群资料', '只有羣主可以修改羣資料', 'グループ管理者のみ編集できます', '그룹 소유자만 수정할 수 있습니다'],
  memberCountSuffix: ['members', 'membres', 'Mitglieder', 'miembros', 'участников', 'membros', 'أعضاء', '位成员', '位成員', '人のメンバー', '명의 멤버'],
  addMeierNickname: ['Set Meier Time nickname', 'Définir le pseudo Meier Time', 'Meier-Time-Namen festlegen', 'Definir nombre de Meier Time', 'Задать ник в Meier Time', 'Definir nome do Meier Time', 'تعيين اسم Meier Time', '设置 Meier 时刻昵称', '設置 Meier 時刻暱稱', 'Meier タイムの名前を設定', 'Meier 타임 닉네임 설정'],
  handleHint: ['3–20 letters, numbers, Chinese or underscores, must be unique', '3 à 20 caractères, unique', '3–20 Zeichen, eindeutig', '3–20 caracteres, único', '3–20 символов, уникально', '3–20 caracteres, único', '3–20 حرفًا، فريد', '3-20 位中文、字母、数字或下划线，不能重复', '3-20 位中文、字母、數字或下劃線，不能重複', '3〜20 文字。重複不可', '3~20자, 중복 불가'],
  handleTaken: ['This name is already taken', 'Ce nom est déjà pris', 'Dieser Name ist vergeben', 'Este nombre ya está en uso', 'Это имя уже занято', 'Este nome já está em uso', 'هذا الاسم مستخدم بالفعل', '该名称已被使用', '該名稱已被使用', 'この名前は使用されています', '이미 사용 중인 이름입니다'],
  maxAttachments: ['Up to 4 attachments', '4 pièces jointes maximum', 'Maximal 4 Anhänge', 'Máximo 4 adjuntos', 'Максимум 4 вложения', 'Máximo de 4 anexos', '4 مرفقات كحد أقصى', '最多 4 个附件', '最多 4 個附件', '添付は最大 4 件', '첨부는 최대 4개'],
  fileTooLarge: ['File must be under 8MB', 'Fichier de 8 Mo maximum', 'Datei maximal 8 MB', 'Archivo máximo 8 MB', 'Файл не больше 8 МБ', 'Arquivo até 8 MB', 'الملف حتى 8 ميغابايت', '文件不能超过 8MB', '文件不能超過 8MB', 'ファイルは 8MB 以下にしてください', '파일은 8MB 이하여야 합니다'],
  errUploadAudio: ['Voice upload failed, please retry', 'Échec de l’envoi vocal', 'Sprachversand fehlgeschlagen', 'Error al enviar voz', 'Не удалось отправить голос', 'Falha ao enviar voz', 'فشل رفع الصوت', '语音上传失败，请重试', '語音上傳失敗，請重試', '音声の送信に失敗しました', '음성 업로드에 실패했습니다'],
  sendFailed: ['Send failed, please retry', 'Échec de l’envoi', 'Senden fehlgeschlagen', 'Error al enviar', 'Ошибка отправки', 'Falha ao enviar', 'فشل الإرسال', '发送失败，请重试', '發送失敗，請重試', '送信に失敗しました', '전송에 실패했습니다'],
  translationOriginal: ['Original', 'Original', 'Original', 'Original', 'Оригинал', 'Original', 'الأصل', '原文', '原文', '原文', '원문'],
  translationLabel: ['Translation', 'Traduction', 'Übersetzung', 'Traducción', 'Перевод', 'Tradução', 'الترجمة', '译文', '譯文', '翻訳', '번역'],
  followEmptyAction: ['Discover people', 'Découvrir', 'Personen entdecken', 'Descubrir', 'Найти людей', 'Descobrir', 'اكتشف أشخاصًا', '去发现用户', '去發現用戶', 'ユーザーを探す', '사용자 찾기'],
  sharedPostOpen: ['Open post', 'Voir le post', 'Beitrag öffnen', 'Ver publicación', 'Открыть пост', 'Ver post', 'عرض المنشور', '查看动态', '查看動態', '投稿を見る', '게시물 열기'],
  postUnavailable: ['Post unavailable', 'Post indisponible', 'Beitrag nicht verfügbar', 'Publicación no disponible', 'Пост недоступен', 'Post indisponível', 'المنشور غير متاح', '动态不可查看', '動態不可查看', '投稿を表示できません', '게시물을 볼 수 없습니다'],
  onlineStatus: ['Online', 'En ligne', 'Online', 'En línea', 'В сети', 'Online', 'متصل', '在线', '在線', 'オンライン', '온라인'],
  offlineStatus: ['Offline', 'Hors ligne', 'Offline', 'Desconectado', 'Не в сети', 'Offline', 'غير متصل', '离线', '離線', 'オフライン', '오프라인'],
  typing: ['typing…', 'écrit…', 'schreibt…', 'escribiendo…', 'печатает…', 'digitando…', 'يكتب…', '正在输入…', '正在輸入…', '入力中…', '입력 중…'],
  seen: ['Read', 'Lu', 'Gelesen', 'Leído', 'Прочитано', 'Lido', 'مقروء', '已读', '已讀', '既読', '읽음'],
  deleteFriendConfirm: ['This removes the chat and space', 'Le chat et l’espace seront supprimés', 'Chat und Space werden gelöscht', 'Se borrarán el chat y el espacio', 'Чат и пространство будут удалены', 'O chat e o espaço serão apagados', 'سيُحذف الدردشة والمساحة', '删除好友后聊天记录和空间都会清空', '刪除好友後聊天記錄和空間都會清空', 'チャットとスペースが削除されます', '채팅과 공간이 삭제됩니다'],
  logoutConfirm: ['You will need to sign in again', 'Vous devrez vous reconnecter', 'Du musst dich erneut anmelden', 'Tendrás que iniciar sesión de nuevo', 'Придётся войти снова', 'Você precisará entrar novamente', 'ستحتاج إلى تسجيل الدخول مجددًا', '退出后需要重新登录才能继续聊天', '退出後需要重新登錄才能繼續聊天', '再度ログインが必要です', '다시 로그인해야 합니다'],
  notificationUnsupported: ['Notifications are not supported', 'Notifications non prises en charge', 'Mitteilungen nicht unterstützt', 'Notificaciones no compatibles', 'Уведомления не поддерживаются', 'Notificações não suportadas', 'الإشعارات غير مدعومة', '当前浏览器不支持系统通知', '當前瀏覽器不支持系統通知', '通知に対応していません', '알림을 지원하지 않습니다'],
  noNewNotifications: ['No new notifications', 'Aucune nouvelle notification', 'Keine neuen Mitteilungen', 'No hay notificaciones nuevas', 'Новых уведомлений нет', 'Nenhuma notificação nova', 'لا إشعارات جديدة', '暂时没有新通知', '暫時沒有新通知', '新しい通知はありません', '새 알림이 없습니다'],
  notifFollow: ['followed you', 'vous a suivi', 'folgt dir', 'te siguió', 'подписался на вас', 'seguiu você', 'تابعك', '关注了你', '關注了你', 'あなたをフォローしました', '회원님을 팔로우했습니다'],
  notifComment: ['commented on your post', 'a commenté votre post', 'hat kommentiert', 'comentó tu publicación', 'прокомментировал', 'comentou seu post', 'علّق على منشورك', '评论了你', '評論了你', 'あなたにコメントしました', '회원님에게 댓글을 남겼습니다'],
  notifReply: ['replied to you', 'vous a répondu', 'hat dir geantwortet', 'te respondió', 'ответил вам', 'respondeu você', 'رد عليك', '回复了你', '回復了你', 'あなたに返信しました', '회원님에게 답글을 남겼습니다'],
  notifMention: ['mentioned you', 'vous a mentionné', 'hat dich erwähnt', 'te mencionó', 'упомянул вас', 'mencionou você', 'أشار إليك', '在评论中 @ 了你', '在評論中 @ 了你', 'コメントであなたを @ しました', '댓글에서 회원님을 @했습니다'],
  notifLike: ['liked your post', 'a aimé votre post', 'gefällt dein Beitrag', 'le gustó tu publicación', 'оценил ваш пост', 'curtiu seu post', 'أعجب بمنشورك', '赞了你的动态', '贊了你的動態', 'あなたの投稿にいいねしました', '회원님의 게시물을 좋아합니다'],
  notifRepost: ['reposted your post', 'a reposté votre post', 'hat deinen Beitrag repostet', 'reposteó tu publicación', 'сделал репост', 'repostou seu post', 'أعاد نشر منشورك', '转发了你的动态', '轉發了你的動態', 'あなたの投稿をリポストしました', '회원님의 게시물을 리포스트했습니다'],
  postsSection: ['Posts', 'Posts', 'Beiträge', 'Publicaciones', 'Посты', 'Posts', 'المنشورات', '帖子', '帖子', '投稿', '게시물'],
  usersSection: ['People', 'Personnes', 'Personen', 'Personas', 'Люди', 'Pessoas', 'الأشخاص', '用户', '用戶', 'ユーザー', '사용자'],
  loadFailed: ['Failed to load', 'Échec du chargement', 'Laden fehlgeschlagen', 'Error al cargar', 'Ошибка загрузки', 'Falha ao carregar', 'فشل التحميل', '加载失败', '加載失敗', '読み込みに失敗', '불러오기 실패'],
  requestSentShort: ['Requested', 'Demandé', 'Angefragt', 'Solicitado', 'Запрос отправлен', 'Solicitado', 'تم الطلب', '已申请', '已申請', '申請済み', '요청함'],
  friendsSection: ['Friends', 'Amis', 'Freunde', 'Amigos', 'Друзья', 'Amigos', 'الأصدقاء', '好友', '好友', '友達', '친구'],
  chatsSection: ['Chats', 'Discussions', 'Chats', 'Chats', 'Чаты', 'Conversas', 'الدردشات', '聊天', '聊天', 'チャット', '채팅'],
  groupsSection: ['Groups', 'Groupes', 'Gruppen', 'Grupos', 'Группы', 'Grupos', 'المجموعات', '群聊', '羣聊', 'グループ', '그룹'],
  accountSearchPlaceholder: ['Enter friend ID or account', 'ID ou compte de l’ami', 'Freund-ID oder Konto', 'ID o cuenta del amigo', 'ID или аккаунт друга', 'ID ou conta do amigo', 'معرّف أو حساب الصديق', '输入好友 ID 或账号', '輸入好友 ID 或賬號', '友達 ID またはアカウント', '친구 ID 또는 계정'],
  notFoundId: ['No user found for this ID', 'Aucun utilisateur pour cet ID', 'Kein Nutzer gefunden', 'No se encontró el ID', 'Пользователь не найден', 'ID não encontrado', 'لم يتم العثور على هذا المعرّف', '没有找到这个 ID', '沒有找到這個 ID', 'この ID のユーザーが見つかりません', '이 ID의 사용자를 찾을 수 없습니다'],
  languageRow: ['Language', 'Langue', 'Sprache', 'Idioma', 'Язык', 'Idioma', 'اللغة', '语言', '語言', '言語', '언어'],
  chooseLanguage: ['Choose language', 'Choisir la langue', 'Sprache wählen', 'Elegir idioma', 'Выберите язык', 'Escolher idioma', 'اختر اللغة', '选择语言', '選擇語言', '言語を選択', '언어 선택'],
  verifiedBadge: ['Verified', 'Compte vérifié', 'Verifiziert', 'Cuenta verificada', 'Подтверждён', 'Conta verificada', 'موثّق', '官方认证', '官方認證', '公式認証', '공식 인증'],
  msgRecalled: ['This message was recalled', 'Ce message a été retiré', 'Diese Nachricht wurde zurückgerufen', 'Este mensaje fue retirado', 'Сообщение отозвано', 'Esta mensagem foi retirada', 'تم سحب هذه الرسالة', '该讯息已被撤回', '該訊息已被撤回', 'このメッセージは撤回されました', '이 메시지는 회수되었습니다'],
  recalledByOwner: ['This message was recalled by the group owner', 'Message retiré par le propriétaire', 'Vom Gruppenbesitzer zurückgerufen', 'Mensaje retirado por el propietario', 'Сообщение отозвано владельцем группы', 'Mensagem retirada pelo dono do grupo', 'تم سحب الرسالة بواسطة مالك المجموعة', '该讯息已被群主撤回', '該訊息已被羣主撤回', 'このメッセージはグループ管理者に撤回されました', '그룹 소유자가 이 메시지를 회수했습니다'],
  recall: ['Recall', 'Retirer', 'Zurückrufen', 'Retirar', 'Отозвать', 'Retirar', 'سحب', '撤回', '撤回', '撤回', '회수'],
  recalledToast: ['Recalled', 'Retiré', 'Zurückgerufen', 'Retirado', 'Отозвано', 'Retirado', 'تم السحب', '已撤回', '已撤回', '撤回しました', '회수했습니다'],
  banTitle: ['You have violated Meier Time rules', 'Vous avez enfreint les règles', 'Sie haben die Regeln verstoßen', 'Has incumplido las normas', 'Вы нарушили правила', 'Você violou as regras', 'لقد خالفت قواعد Meier Time', '您已违反 Meier 时刻规则', '您已違反 Meier 時刻規則', 'Meier タイムの規則に違反しました', 'Meier 타임 규칙을 위반했습니다'],
  banLimited: ['Your account is restricted. The ban ends on {end}; {remain} remaining.', 'Votre compte est limité. Fin le {end}, reste {remain}.', 'Ihr Konto ist eingeschränkt. Ende am {end}, verbleibend {remain}.', 'Tu cuenta está restringida. Termina el {end}; quedan {remain}.', 'Аккаунт ограничен. Разблокировка {end}, осталось {remain}.', 'Sua conta está restrita. Termina em {end}; restam {remain}.', 'حسابك مقيّد. ينتهي في {end}، المتبقي {remain}.', '您的账号已被限制使用 Meier 时刻。封禁将于 {end} 解除，剩余时间为 {remain}。', '您的賬號已被限制使用 Meier 時刻。封禁將於 {end} 解除，剩餘時間爲 {remain}。', 'アカウントは制限されています。{end} に解除され、残り {remain} です。', '계정이 제한되었습니다. {end}에 해제되며 남은 시간은 {remain}입니다.'],
  banPermanent: ['Your account is permanently restricted from Meier Time. Contact support to appeal.', 'Votre compte est limité définitivement. Contactez le support.', 'Ihr Konto ist dauerhaft eingeschränkt. Kontaktieren Sie den Support.', 'Tu cuenta está restringida de forma permanente. Contacta con soporte.', 'Аккаунт ограничен навсегда. Обратитесь в поддержку.', 'Sua conta está restrita permanentemente. Fale com o suporte.', 'حسابك مقيّد بشكل دائم. تواصل مع الدعم.', '您的账号已被永久限制使用 Meier 时刻。如有异议，请通过申诉渠道联系平台。', '您的賬號已被永久限制使用 Meier 時刻。如有異議，請通過申訴渠道聯繫平臺。', 'アカウントは永久に制限されています。異議がある場合はお問い合わせください。', '계정이 영구적으로 제한되었습니다. 이의가 있으면 고객센터에 문의하세요.'],
  banReason: ['Reason', 'Motif', 'Grund', 'Motivo', 'Причина', 'Motivo', 'السبب', '封禁原因', '封禁原因', '理由', '사유'],
  banStart: ['Ban start', 'Début', 'Beginn', 'Inicio', 'Начало', 'Início', 'بداية الحظر', '封禁开始时间', '封禁開始時間', '開始日時', '차단 시작'],
  banEnd: ['Ban end', 'Fin', 'Ende', 'Fin', 'Окончание', 'Fim', 'نهاية الحظر', '封禁结束时间', '封禁結束時間', '終了日時', '차단 종료'],
  banPermanentLabel: ['Permanent', 'Permanent', 'Dauerhaft', 'Permanente', 'Навсегда', 'Permanente', 'دائم', '永久', '永久', '永久', '영구'],
  banNoticeHint: ['A related notice has been sent to your Meier Time notifications.', 'Une notification a été envoyée dans Meier Time.', 'Eine Mitteilung wurde an Meier Time gesendet.', 'Se envió un aviso a tus notificaciones.', 'Уведомление отправлено в Meier Time.', 'Um aviso foi enviado ao Meier Time.', 'تم إرسال إشعار إلى Meier Time.', '相关通知已发送到 Meier 时刻通知列表。', '相關通知已發送到 Meier 時刻通知列表。', '関連する通知は Meier タイムの通知に送信されました。', '관련 알림이 Meier 타임 알림으로 전송되었습니다.'],
  adminInviteTitle: ['Admin invite code', 'Code admin', 'Admin-Einladungscode', 'Código de administrador', 'Код администратора', 'Código de administrador', 'رمز دعوة المدير', '管理员邀请码', '管理員邀請碼', '管理者招待コード', '관리자 초대 코드'],
  adminInviteHint: ['The code is verified on the server.', 'Le code est vérifié sur le serveur.', 'Der Code wird auf dem Server geprüft.', 'El código se verifica en el servidor.', 'Код проверяется на сервере.', 'O código é verificado no servidor.', 'يتم التحقق من الرمز على الخادم.', '输入最高管理员邀请码后，验证将在服务器完成。', '輸入最高管理員邀請碼後，驗證將在服務器完成。', 'コードはサーバーで検証されます。', '코드는 서버에서 검증됩니다.'],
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
    const raw = String(item || '').toLowerCase();
    // 繁体：zh-TW / zh-HK / zh-Hant
    if (/^zh-(tw|hk|mo|hant)/.test(raw)) return 'zh-Hant';
    const base = raw.split('-')[0];
    if (CODES.includes(base)) return base;
  }
  return 'zh';
}

let current = detectLanguage();

function applyDocument() {
  try {
    document.documentElement.lang =
      current === 'zh' ? 'zh-CN' : current === 'zh-Hant' ? 'zh-Hant' : current;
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
