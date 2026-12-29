

  const CLOUDINARY_CLOUD_NAME = "nnag6nrm";
const CLOUDINARY_IMAGE_PRESET = "lebbook_video";
const CLOUDINARY_VIDEO_PRESET = "vedio-Upload";
const CLOUDINARY_IMAGE_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const CLOUDINARY_VIDEO_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
        let videos = [];
        let currentUser = null;
        let selectedAvatarFile = null;
        let currentPlayingVideo = null;
        let userSubscriptions = [];
        let userLikedVideos = [];
        let categories = [];
        let unreadNotificationsCount = 0;

        const ADMIN_UID = '8kAqTJCIQ6aloY0NmumLk12vxNg1';

        document.addEventListener('DOMContentLoaded', function() {
            initializeApp();
        });

        function initializeApp() {
            console.log('🚀 بدء تهيئة التطبيق...');

            setupEventListeners();
            setupAuthStateListener();
            setupAvatarUpload();
            loadCategories();

            const closePlayerBtn = document.getElementById('closePlayer');
            if (closePlayerBtn) {
                closePlayerBtn.addEventListener('click', closeVideoPlayer);
            }

            initializeSearch();
            setupRealtimeListeners();

            loadVideos();

            setTimeout(() => {
                if (isAdmin()) {
                 
                    console.log('🎯 أدوات المدير مفعلة');
                }
            }, 1000);

            console.log('✅ تم تهيئة التطبيق بنجاح');
        }

        function toggleVideoSource() {
            const source = document.querySelector('input[name="videoSource"]:checked').value;
            document.getElementById('youtubeSourceSection').style.display = source === 'youtube' ? 'block' : 'none';
            document.getElementById('cloudinarySourceSection').style.display = source === 'cloudinary' ? 'block' : 'none';
        }
 

async function syncUserAvatars(imageUrl, fallbackLetter = 'ا') {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser?.uid) return;

    const uid = String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    // الصورة الأساسية للحساب الحالي
    const finalUrl =
        imageUrl ||
        (headerImg && headerImg.src !== location.href
            ? headerImg.src
            : '');

    if (!finalUrl || !/^https?:\/\//i.test(finalUrl)) return;

    // تحديث الصورة الأساسية
    if (headerImg) {
        headerImg.src = finalUrl;
        headerImg.style.display = 'block';
    }

    // تحديث عناصر المستخدم الحالي فقط
    const selectors = [
        '.channel-avatar[data-user-id]',
        '.channel-avatar-circle[data-user-id]',
        '.channel-avatar-large[data-user-id]',
        '.comment-avatar[data-user-id]'
    ];

    document.querySelectorAll(selectors.join(',')).forEach(element => {
        if (String(element.dataset.userId) !== uid) return;

        applyPublicAvatar(element, finalUrl, fallbackLetter);
    });

    // تحديث الملف العام ليتمكن الآخرون من رؤية الصورة
    try {
        await database.ref(`publicProfiles/${uid}`).update({
            avatar: finalUrl,
            displayName:
                activeUser.displayName ||
                activeUser.userName ||
                'مستخدم'
        });

        console.log('✅ تمت مزامنة الصورة الأساسية والملف العام:', uid);

    } catch (error) {
        console.error('خطأ في حفظ الصورة العامة:', error);
    }
}

async function loadViewedChannelAvatar(channelUserId, channelName = 'ا') {
    const element = document.getElementById('channelAvatar');

    if (!element || !channelUserId) {
        console.warn('لم يتم تحديد صاحب القناة');
        return;
    }

    const uid = String(channelUserId);

    element.dataset.userId = uid;
    element.textContent = channelName.charAt(0) || 'ا';

    try {
        const snapshot = await database
            .ref(`publicProfiles/${uid}`)
            .once('value');

        const profile = snapshot.val();

        if (element.dataset.userId !== uid) return;

        if (!profile?.avatar) {
            console.warn('لا توجد صورة في publicProfiles:', uid);
            return;
        }

        const img = new Image();

        img.onload = () => {
            if (element.dataset.userId !== uid) return;

            element.replaceChildren(img);
            element.style.backgroundImage = 'none';
        };

        img.onerror = () => {
            console.error('تعذر تحميل صورة القناة:', profile.avatar);
        };

        img.src = profile.avatar;
        img.alt = profile.displayName || channelName;

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            borderRadius: '50%',
            display: 'block'
        });

    } catch (error) {
        console.error('خطأ في تحميل صورة القناة:', error);
    }
}

 
 (function () {
  'use strict';

  // ---- 1. حالة الصوت والتفاعل ----
  if (typeof window.isPreviewMuted === 'undefined') {
    window.isPreviewMuted = true;
  }
  let hasEverInteracted = false;

  document.addEventListener(
    'pointerdown',
    () => {
      hasEverInteracted = true;
    },
    { capture: true, once: true }
  );

  // ---- 2. حالة المعاينة وتتبع الثواني ----
  const previewProgressMap = {};
  let previewStartTime = 0;
  let activeVideoKey = null;
  let activeIsIframe = false;

  function getCurrentElapsedSeconds(videoKey) {
    const base = previewProgressMap[videoKey] || 0;
    if (activeVideoKey === videoKey && activeIsIframe && previewStartTime > 0) {
      return base + Math.floor((Date.now() - previewStartTime) / 1000);
    }
    return base;
  }

  function saveCurrentPreviewProgress() {
    if (activeVideoKey && activeIsIframe && previewStartTime > 0) {
      const elapsedSeconds = Math.floor((Date.now() - previewStartTime) / 1000);
      if (elapsedSeconds > 0) {
        previewProgressMap[activeVideoKey] =
          (previewProgressMap[activeVideoKey] || 0) + elapsedSeconds;
      }
    }
    previewStartTime = 0;
    activeVideoKey = null;
    activeIsIframe = false;
  }

  // ---- 3. بناء رابط يوتيوب الكامل والصحيح (مع www) ----
  function buildYouTubeEmbedUrl(ytId, isMuted, startSec = 0) {
    const startParam = startSec > 0 ? '&start=' + Math.floor(startSec) : '';
    const originParam =
      location.origin && location.origin.startsWith('http')
        ? '&origin=' + encodeURIComponent(location.origin)
        : '';
    const baseYt = ['https://www.youtube.com', 'embed', ytId].join('/');
    return (
      baseYt +
      '?autoplay=1&mute=' +
      (isMuted ? '1' : '0') +
      '&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1' +
      originParam +
      startParam
    );
  }

  // ---- 4. مزامنة الصوت لـ YouTube Iframe و Cloudinary Video ----
  function syncFrameAudio(frame, shouldMute) {
    if (!frame) return;

    if (frame.tagName === 'IFRAME') {
      const ytId = frame.dataset.ytId || extractYouTubeId(frame.src);
      if (!ytId) return;

      // حفظ التقدم الحالي قبل تحديث الإطار حتى يكمل من نفس الثانية
      const currentSec = getCurrentElapsedSeconds(ytId);
      if (activeVideoKey === ytId) {
        previewProgressMap[ytId] = currentSec;
        previewStartTime = Date.now();
      }

      // تحديث الرابط مباشرة داخل نقرة المستخدم يضمن عمل الصوت في Chrome دون توقف
      frame.src = buildYouTubeEmbedUrl(ytId, shouldMute, currentSec);
    } else if (frame.tagName === 'VIDEO') {
      if (shouldMute) {
        frame.muted = true;
        frame.setAttribute('muted', '');
        if (frame.paused) frame.play().catch(() => {});
      } else {
        frame.removeAttribute('muted');
        frame.muted = false;
        frame.volume = 1;

        const p = frame.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            frame.muted = true;
            frame.setAttribute('muted', '');
            window.isPreviewMuted = true;
            const icon = frame.parentElement?.querySelector('.preview-mute-btn i');
            if (icon) icon.className = 'fas fa-volume-mute';
            frame.play().catch(() => {});
          });
        }
      }
    }
  }

  // ---- 5. دوال استخراج المعرّفات ----
  function extractYouTubeId(input) {
    if (!input || typeof input !== 'string') return null;
    const s = input.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.hostname === 'youtu.be') {
        const id = u.pathname.slice(1).split('/')[0];
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    } catch (_) {
      const m = s.match(/(?:v=|\/)([A-Za-z0-9_-]{11})(?:[&?/]|$)/);
      if (m) return m[1];
    }
    return null;
  }

  function normalizeCloudinaryUrl(url) {
    if (!url || !url.includes('cloudinary.com')) return url;
    const qIndex = url.indexOf('?');
    const base = qIndex === -1 ? url : url.slice(0, qIndex);
    const query = qIndex === -1 ? '' : url.slice(qIndex);
    let fixed = base.replace(/\.(jpg|jpeg|png|webp|gif)$/i, '.mp4');
    if (!/\/upload\/[^/]*q_auto/.test(fixed)) {
      fixed = fixed.replace('/upload/', '/upload/q_auto:low,w_480/');
    }
    return fixed + query;
  }

  function buildPreviewHtml(ytId, videoUrl, startSec = 0) {
    const isYt = Boolean(ytId);
    // يوتيوب يبدأ دائماً صامتاً عند التمرير بالماوس حتى لا يحظره Chrome
    const startMuted = window.isPreviewMuted || !hasEverInteracted;
    const muteIcon = startMuted ? 'fa-volume-mute' : 'fa-volume-up';

    const muteBtnHtml = `
      <button type="button" class="preview-mute-btn" title="كتم / تشغيل الصوت">
        <i class="fas ${muteIcon}"></i>
      </button>
    `;

    if (ytId) {
      const ytEmbedSrc = buildYouTubeEmbedUrl(ytId, startMuted, startSec);
      return `
        <iframe class="hover-preview-frame" data-yt-id="${ytId}" style="pointer-events:none;" src="${ytEmbedSrc}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
        ${muteBtnHtml}
      `;
    }

    if (videoUrl) {
      return `
        <video class="hover-preview-frame" style="pointer-events:none;" src="${videoUrl}" muted loop playsinline></video>
        ${muteBtnHtml}
      `;
    }

    return '';
  }

  function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach((v) => {
      v.pause();
      v.muted = true;
      v.removeAttribute('src');
      v.load();
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach((el) => el.remove());
  }

  // ---- 6. بدء المعاينة عند المرور بالماوس ----
  function startCardPreview(card, delay = 300) {
    if (!card || card === window.activePreviewCard) return;

    clearTimeout(window.previewDelayTimer);
    if (window.activePreviewCard) {
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }

    window.activePreviewCard = card;
    const thumbBox = card.querySelector('.video-thumbnail, .suggested-thumbnail');
    if (!thumbBox) return;

    window.previewDelayTimer = setTimeout(() => {
      if (window.activePreviewCard !== card) return;

      const img = thumbBox.querySelector('img');
      const imgSrc = img ? img.src : '';
      const cardId = card.getAttribute('data-video-id');

      let ytId = null;
      let videoUrl = '';
      let foundVideo = null;

      if (typeof videos !== 'undefined' && Array.isArray(videos)) {
       foundVideo = cardId
    ? videos.find(v => String(v.id) === String(cardId))
    : videos.find((v) => {
        if (!v.thumbnail) return false;
        if (v.thumbnail === imgSrc) return true;

        try {
            return new URL(v.thumbnail, location.origin).href === imgSrc;
        } catch {
            return false;
        }
    });
}
      if (foundVideo) {
        const url = foundVideo.url || foundVideo.videoUrl || '';
        const isYouTube =
          foundVideo.platform === 'youtube' ||
          url.includes('youtube.com') ||
          url.includes('youtu.be');

        if (isYouTube) {
          ytId = extractYouTubeId(foundVideo.videoId) || extractYouTubeId(url);
        } else {
          videoUrl = normalizeCloudinaryUrl(url);
        }
      } else if (imgSrc.includes('ytimg.com') || imgSrc.includes('youtube.com')) {
        const ytMatch = imgSrc.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (ytMatch) ytId = ytMatch[1];
      }

      const videoKey = ytId || videoUrl;
      if (!videoKey || thumbBox.querySelector('.hover-preview-frame')) return;

      const savedSeconds = previewProgressMap[videoKey] || 0;
      activeVideoKey = videoKey;
      activeIsIframe = Boolean(ytId);
      previewStartTime = Date.now();

      thumbBox.insertAdjacentHTML('beforeend', buildPreviewHtml(ytId, videoUrl, savedSeconds));
      const frame = thumbBox.querySelector('.hover-preview-frame');
      if (!frame) return;

     if (frame.tagName === 'IFRAME') {

    let revealed = false;

    const reveal = () => {
        if (revealed) return;

        revealed = true;

        setTimeout(() => {
            frame.classList.add('is-ready');
        }, 350);
    };

    frame.addEventListener('load', reveal, { once: true });

    setTimeout(reveal, 1200);

} else {
        const wantSound = !window.isPreviewMuted && hasEverInteracted;

        function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
// تحديث مدة الفيديو في البطاقة العادية
const syncCardDuration = () => {
    const seconds = frame.duration;

    if (!Number.isFinite(seconds) || seconds <= 0) return;

    const formatted = formatDuration(seconds);
    const videoId = foundVideo?.id || cardId;

    if (videoId) {
        updateVideoDuration(videoId, formatted);
    } else {
        const durationEl = card.querySelector('.suggested-duration');
        if (durationEl) {
            durationEl.textContent = formatted;
        }
    }

    console.log('تم استخراج مدة الفيديو:', formatted);
};

// الاستماع لتحميل معلومات الفيديو
frame.addEventListener('loadedmetadata', syncCardDuration);
frame.addEventListener('durationchange', syncCardDuration);

// إذا كانت المدة محملة مسبقاً
if (frame.readyState >= 1) {
    syncCardDuration();
}

        frame.addEventListener('timeupdate', () => {
          if (activeVideoKey === videoKey) {
            previewProgressMap[videoKey] = Math.floor(frame.currentTime);
          }
        });

        frame.addEventListener(
          'playing',
          () => {
            frame.classList.add('is-ready');
            if (wantSound) {
              syncFrameAudio(frame, false);
            }
          },
          { once: true }
        );

        frame.muted = true;
        frame.play().catch(() => {});
      }
    }, delay);
  }

  // ---- 7. مستمعو الأحداث ----
  document.addEventListener('mouseover', (e) => {
    if (window.matchMedia('(hover: none)').matches) return;
    const card = e.target.closest('.video-card, .suggested-video');
    if (card) startCardPreview(card, 10);
     
  });

  document.addEventListener('mouseout', (e) => {
    if (!window.activePreviewCard) return;
    if (!window.activePreviewCard.contains(e.relatedTarget)) {
      clearTimeout(window.previewDelayTimer);
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }
  });

  document.addEventListener(
    'click',
    (e) => {
      // أ. زر الصوت
      const muteBtn = e.target.closest('.preview-mute-btn');
      if (muteBtn) {
        e.preventDefault();
        e.stopPropagation();

        hasEverInteracted = true;
        const card = muteBtn.closest('.video-card, .suggested-video');
        const frame = card ? card.querySelector('.hover-preview-frame') : null;
        const icon = muteBtn.querySelector('i');

        const currentlyMuted = icon
          ? icon.classList.contains('fa-volume-mute')
          : window.isPreviewMuted;
        const nextMuted = !currentlyMuted;

        window.isPreviewMuted = nextMuted;

        if (icon) {
          icon.className = nextMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
        }

        syncFrameAudio(frame, nextMuted);
        return;
      }

      // ب. النقر على البطاقة لفتح النافذة العائمة وإيقاف المعاينة
      const card = e.target.closest('.video-card, .suggested-video');
      if (card) {
        clearTimeout(window.previewDelayTimer);
        saveCurrentPreviewProgress();
        stopAndRemovePreview(card);
        window.activePreviewCard = null;
      }
    },
    true
  );

 
// تنسيق المدة
function formatYTCardDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    return hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${mins}:${String(secs).padStart(2, '0')}`;
}


  // ---- 8. تصدير الدوال والمتغيرات ----
  window.previewProgressMap = previewProgressMap;
  window.syncFrameAudio = syncFrameAudio;
  window.stopAndRemovePreview = stopAndRemovePreview;
  window.startCardPreview = startCardPreview;
  window.saveCurrentPreviewProgress = saveCurrentPreviewProgress;
  window.buildPreviewHtml = buildPreviewHtml;
})();


 
       function loadSuggestedVideos(currentVideoId) {
    const suggestedVideosContainer = document.getElementById('suggestedVideos');
    if (!suggestedVideosContainer) return;

    const suggested = videos
        .filter(video => video.id !== currentVideoId)
        .slice(0, 5);

    if (suggested.length === 0) {
        suggestedVideosContainer.innerHTML = `
            <div class="empty-suggestions">
                <i class="fas fa-video-slash"></i>
                <p>لا توجد فيديوهات مقترحة</p>
            </div>
        `;
        return;
    }

    let html = '<h3>فيديوهات مقترحة</h3>';

    suggested.forEach(video => {
        const videoSrc = video.url || video.videoUrl || '';
        html += `
               <div class="suggested-video" data-video-id="${video.id}" onclick="playVideo('${video.id}')">
                  <div class="suggested-thumbnail" style="position: relative; overflow: hidden;">
                    <img src="${video.thumbnail || 'https://placehold.co'}" 
                         alt="${video.title}"
                         onerror="this.src='https://placehold.co'">
                    ${videoSrc ? `
                     
                    ` : ''}
                    <div class="suggested-duration">${video.duration || '--:--'}</div>
                </div>
                <div class="suggested-info">
                    <h4 class="suggested-title">${video.title || 'بدون عنوان'}</h4>
                    <p class="suggested-channel">${video.userName || 'مستخدم'}</p>
                    <div class="suggested-meta">
                        <span>${video.views || 0} 👁</span>
                        <span>•</span>
                        <span>${formatDate(video.createdAt)}</span>
                    </div>
                </div>
            </div>
        `;
    });

       suggestedVideosContainer.innerHTML = html;

    const suggestedCards = suggestedVideosContainer.querySelectorAll('.suggested-video');
    suggested.forEach((video, index) => {
        if (suggestedCards[index]) {
            attachHoverPreview(suggestedCards[index], '.suggested-thumbnail', video);
        }
    });
}




        function showGlobalMessage(message, type = 'info') {

            const existingMessage = document.getElementById('globalMessage');
            if (existingMessage) {
                existingMessage.remove();
            }

            const messageDiv = document.createElement('div');
            messageDiv.id = 'globalMessage';
            messageDiv.className = `global-message ${type}`;
            messageDiv.innerHTML = `
        <div class="message-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="close-message" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

            document.body.appendChild(messageDiv);

            setTimeout(() => {
                if (messageDiv.parentNode) {
                    messageDiv.remove();
                }
            }, 5000);
        }

        function showMessage(elementId, message, type = 'info') {
            const element = document.getElementById(elementId);
            if (!element) return;

            element.innerHTML = `
        <div class="message ${type}">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;

            setTimeout(() => {
                element.innerHTML = '';
            }, 5000);
        }

        function getRandomColor() {
            const colors = [
                '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57',
                '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43',
                '#ee5253', '#10ac84', '#0abde3', '#341f97', '#01a3a4'
            ];
            return colors[Math.floor(Math.random() * colors.length)];
        }

    function setupAuthStateListener() {
    auth.onAuthStateChanged((user) => {
        currentUser = user;
        console.log('🔐 حالة المستخدم:', user ? 'مسجل دخول' : 'غير مسجل');

        updateUI();

        if (user) {
            const firstLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : 'ا';
            // تحديث مبدئي إذا كانت الصورة في حساب Auth
            if (user.photoURL) {
                syncUserAvatars(user.photoURL, firstLetter);
            }

            loadUserData(user.uid);
            loadUserAvatarFromDB(); 
            if (isAdmin()) {
                // أدوات المدير
            }
        } else {
            // إعادة الأيقونات إلى الحرف الافتراضي عند تسجيل الخروج
            syncUserAvatars(null, 'ا');
        }
    });
}



        function setupEventListeners() {

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);

            document.getElementById('commentInput').addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    addComment();
                }
            });

            function isAdmin() {
                return currentUser && currentUser.uid === ADMIN_UID;
            }

         

           

            document.addEventListener('click', function(event) {
                const userDropdown = document.getElementById('userDropdown');
                const notificationsModal = document.getElementById('notificationsModal');
                const userAvatar = document.querySelector('.user-avatar');
                const notificationBtn = document.querySelector('.fa-bell').closest('.icon-btn');

                if (userDropdown && userDropdown.style.display === 'block' &&
                    !userDropdown.contains(event.target) &&
                    !userAvatar.contains(event.target)) {
                    closeUserDropdown();
                }

                if (notificationsModal && notificationsModal.style.display === 'block' &&
                    !notificationsModal.contains(event.target) &&
                    !notificationBtn.contains(event.target)) {
                    closeNotifications();
                }
            });
        }

async function registerUser() {
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;

    if (!name || !email || !password || !confirmPassword) {
        showMessage('registerMessage', 'يرجى ملء جميع الحقول', 'error');
        return;
    }
    if (!validateEmail(email)) {
        showMessage('registerMessage', 'البريد الإلكتروني غير صالح', 'error');
        return;
    }
    if (password.length < 6) {
        showMessage('registerMessage', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
        return;
    }
    if (password !== confirmPassword) {
        showMessage('registerMessage', 'كلمتا المرور غير متطابقتين', 'error');
        return;
    }

    const registerBtn = document.getElementById('registerBtn');
    const originalText = registerBtn.innerHTML;
    registerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري إنشاء الحساب...';
    registerBtn.disabled = true;

    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        await user.updateProfile({ displayName: name });

        let avatarUrl = '';
        if (selectedAvatarFile) {
            try {
                avatarUrl = await uploadToCloudinary(selectedAvatarFile, 'image');
                await user.updateProfile({ photoURL: avatarUrl });
            } catch (err) {
                console.warn('⚠️ فشل رفع الصورة الشخصية:', err);
            }
        }

        await database.ref('users/' + user.uid).set({
            name,
            email,
            avatar: avatarUrl,
            createdAt: new Date().toISOString()
        });

        showMessage('registerMessage', 'تم إنشاء الحساب بنجاح!', 'success');
        setTimeout(() => showPage('home-page'), 1500);
    } catch (error) {
        console.error('❌ خطأ في التسجيل:', error);
        let msg = 'حدث خطأ أثناء إنشاء الحساب';
        if (error.code === 'auth/email-already-in-use') msg = 'البريد الإلكتروني مستخدم بالفعل';
        else if (error.code === 'auth/weak-password') msg = 'كلمة المرور ضعيفة جداً';
        else if (error.code === 'auth/invalid-email') msg = 'البريد الإلكتروني غير صالح';
        showMessage('registerMessage', msg, 'error');
    } finally {
        registerBtn.innerHTML = originalText;
        registerBtn.disabled = false;
    }
}
        async function setUserAsAdmin(targetUserId) {
            if (!currentUser || currentUser.uid !== '8kAqTJCIQ6aloY0NmumLk12vxNg1') {
                console.error('❌ فقط المدير الرئيسي يمكنه تعيين مدراء');
                return;
            }

            try {
                await database.ref('userRoles/' + targetUserId).set(['admin']);
                console.log('✅ تم تعيين المستخدم كمدير:', targetUserId);
            } catch (error) {
                console.error('❌ خطأ في تعيين المدير:', error);
            }
        }

        async function loadUserAvatarFromDB() {
            if (!currentUser) return;
              
            try {
                const userSnapshot = await database.ref('users/' + currentUser.uid).once('value');
                if (userSnapshot.exists()) {
                    const userData = userSnapshot.val();
                    if (userData.avatar) {

                        updateAvatarInUI(userData.avatar);
                    }
                }
            } catch (error) {
                console.error('❌ خطأ في تحميل الصورة من قاعدة البيانات:', error);
            }
        }

       function updateAvatarInUI(avatarUrl) {
    const firstLetter = currentUser && currentUser.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'ا';

    const headerAvatar = document.getElementById('headerAvatarImage');
    const headerIcon = document.getElementById('headerAvatarIcon');

    if (headerAvatar && avatarUrl) {
        headerAvatar.src = avatarUrl;
        headerAvatar.style.display = 'block';
        if (headerIcon) headerIcon.style.display = 'none';
    }

    const profileAvatar = document.getElementById('profileAvatarImage');
    const profileAvatarIcon = document.querySelector('#profileAvatar i');
     
    if (profileAvatar && avatarUrl) {
        profileAvatar.src = avatarUrl;
        profileAvatar.style.display = 'block';
        if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
    }

    syncUserAvatars(avatarUrl, firstLetter);
}

function toArray(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') return Object.values(value);
    return [value];
}

        function loadUserData() {
            if (!currentUser) return;

         database.ref('users/' + currentUser.uid + '/subscriptions').on('value', (snapshot) => {
    userSubscriptions = toArray(snapshot.val());
});

database.ref('users/' + currentUser.uid + '/likedVideos').on('value', (snapshot) => {
    userLikedVideos = toArray(snapshot.val());
});
            loadNotifications();
        }

        function loadCategories() {
            database.ref('categories').once('value')
                .then((snapshot) => {
                    categories = [];
                    if (snapshot.exists()) {
                        snapshot.forEach((childSnapshot) => {
                            categories.push({
                                id: childSnapshot.key,
                                ...childSnapshot.val()
                            });
                        });
                    } else {

                        const defaultCategories = [{
                                name: 'الموسيقى',
                                color: '#ff6b6b'
                            },
                            {
                                name: 'البرمجة',
                                color: '#4ecdc4'
                            },
                            {
                                name: 'الألعاب',
                                color: '#45b7d1'
                            },
                            {
                                name: 'الرياضة',
                                color: '#96ceb4'
                            },
                            {
                                name: 'الطبخ',
                                color: '#feca57'
                            },
                            {
                                name: 'الأخبار',
                                color: '#ff9ff3'
                            },
                            {
                                name: 'المقابلات',
                                color: '#54a0ff'
                            },
                            {
                                name: 'الكوميديا',
                                color: '#5f27cd'
                            },
                            {
                                name: 'التعليم',
                                color: '#00d2d3'
                            }
                        ];

                        defaultCategories.forEach((category, index) => {
                            const categoryId = database.ref('categories').push().key;
                            database.ref('categories/' + categoryId).set({
                                name: category.name,
                                color: category.color,
                                order: index,
                                createdAt: new Date().toISOString()
                            });
                        });

                        loadCategories(); // إعادة تحميل التصنيفات بعد إضافتها
                        return;
                    }

                    updateCategoriesUI();
                })
                .catch((error) => {
                    console.error('Error loading categories:', error);
                });
        }

        function updateCategoriesUI() {

            const categoriesBar = document.getElementById('categoriesBar');
            if (categoriesBar) {

                const allBtn = categoriesBar.querySelector('.category-btn');
                categoriesBar.innerHTML = '';
                categoriesBar.appendChild(allBtn);

                categories.forEach(category => {
                    const categoryBtn = document.createElement('button');
                    categoryBtn.className = 'category-btn';
                    categoryBtn.textContent = category.name;
                    categoryBtn.setAttribute('data-category-id', category.id);
                    categoryBtn.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        this.classList.add('active');
                        filterVideosByCategory(category.id);
                    });
                    categoriesBar.appendChild(categoryBtn);
                });
            }

            const sidebarCategories = document.getElementById('sidebarCategories');
            if (sidebarCategories) {
                sidebarCategories.innerHTML = '';

                categories.forEach(category => {
                    const categoryItem = document.createElement('div');
                    categoryItem.className = 'sidebar-item';
                    categoryItem.innerHTML = `
                        <i class="fas fa-tag" style="color: ${category.color}"></i>
                        <span>${category.name}</span>
                    `;
                    categoryItem.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        const targetBtn = document.querySelector(`.category-btn[data-category-id="${category.id}"]`);
                        if (targetBtn) targetBtn.classList.add('active');
                        filterVideosByCategory(category.id);
                        setActiveSidebarItem(this);
                    });
                    sidebarCategories.appendChild(categoryItem);
                });
            }

            const videoCategorySelect = document.getElementById('videoCategory');
            if (videoCategorySelect) {
                videoCategorySelect.innerHTML = '<option value="">اختر تصنيف</option>';

                categories.forEach(category => {
                    const option = document.createElement('option');
                    option.value = category.id;
                    option.textContent = category.name;
                    videoCategorySelect.appendChild(option);
                });
            }

            updateCategoriesManagementPage();
        }

        function filterVideosByCategory(categoryId) {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '';

            if (categoryId === 'all') {
                videos.forEach(video => {
                    const videoCard = createVideoCard(video);
                    videoGrid.appendChild(videoCard);
                });
                return;
            }

            const filteredVideos = videos.filter(video => video.category === categoryId);

            if (filteredVideos.length === 0) {
                videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات في هذا التصنيف</h3>
                        <p>جرب تصنيفاً آخر أو أضف فيديوهات جديدة</p>
                    </div>
                `;
                return;
            }

            filteredVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                videoGrid.appendChild(videoCard);
            });
        }

        function addCategory() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تصنيف', 'error');
                return;
            }

            const categoryNameInput = document.getElementById('newCategoryName');
            const categoryName = categoryNameInput.value.trim();

            if (!categoryName) {
                showGlobalMessage('يرجى إدخال اسم التصنيف', 'error');
                return;
            }

            const categoryId = database.ref('categories').push().key;
            const categoryData = {
                name: categoryName,
                color: getRandomColor(),
                order: categories.length,
                createdBy: currentUser.uid,
                createdAt: new Date().toISOString()
            };

            database.ref('categories/' + categoryId).set(categoryData)
                .then(() => {
                    showGlobalMessage('تم إضافة التصنيف بنجاح', 'success');
                    categoryNameInput.value = '';
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error adding category:', error);
                    showGlobalMessage('حدث خطأ في إضافة التصنيف', 'error');
                });
        }

        function deleteCategory(categoryId) {
            if (!confirm('هل أنت متأكد من حذف هذا التصنيف؟')) {
                return;
            }

            database.ref('categories/' + categoryId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التصنيف بنجاح', 'success');
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error deleting category:', error);
                    showGlobalMessage('حدث خطأ في حذف التصنيف', 'error');
                });
        }

        function updateCategoriesManagementPage() {
            const categoriesList = document.getElementById('categoriesList');
            if (!categoriesList) return;

            categoriesList.innerHTML = '';

            categories.forEach(category => {
                const categoryTag = document.createElement('div');
                categoryTag.className = 'category-tag';
                categoryTag.innerHTML = `
                    <span>${category.name}</span>
                    <button class="delete-category" onclick="deleteCategory('${category.id}')">
                        <i class="fas fa-times"></i>
                    </button>
                `;
                categoriesList.appendChild(categoryTag);
            });
        }

        function loadVideos() {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            database.ref('videos').orderByChild('createdAt').limitToLast(50).once('value')
                .then((snapshot) => {
                    videoGrid.innerHTML = '';
                    if (!snapshot.exists()) {
                        videos = [];
                        videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>كن أول من يضيف فيديو إلى المنصة</p>
                    </div>`;
                        return;
                    }

                    videos = [];
                    snapshot.forEach(child => {
                        videos.push({
                            id: child.key,
                            ...child.val()
                        });
                    });
                    videos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

                    videos.forEach(video => {
                        const card = createVideoCard(video);
                        if (card) videoGrid.appendChild(card);
                    });

                })
                .catch(error => {
                    console.error('❌ خطأ في تحميل الفيديوهات:', error);
                    videoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل الفيديوهات</h3>
                    <p>يرجى المحاولة مرة أخرى</p>
                </div>`;
                });
        }

 

function playVideo(videoId, fastMode = false) {
  clearTimeout(previewDelayTimer);
if (activePreviewCard) {
    stopAndRemovePreview(activePreviewCard);
    activePreviewCard = null;
}

 const video = videos.find(v => String(v.id) === String(videoId));

if (video && video.userId) {
    loadViewedChannelAvatar(
        video.userId,
        video.userName || 'ا'
    );
}

    currentPlayingVideo = video;

    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');
 
    const videoIframeContainer = document.getElementById('videoIframeContainer');
    const videoTitle = document.getElementById('videoTitle');
    const videoTitlelarge = document.getElementById('videoTitlelarge'); 
    const videoViews = document.getElementById('videoViews');
    const channelName = document.getElementById('channelName');
    const channelAvatar = document.getElementById('channelAvatar');
    const channelSubs = document.getElementById('channelSubs');
    const videoDescription = document.getElementById('videoDescription');
    const likeCount = document.getElementById('likeCount');
    const dislikeCount = document.getElementById('dislikeCount');
    const likeBtn = document.getElementById('likeBtn');
    const dislikeBtn = document.getElementById('dislikeBtn');
    const subscribeBtn = document.getElementById('subscribeBtn');

    videoTitlelarge.textContent = video.title || 'بدون عنوان '; 
    videoTitle.textContent = video.title || 'بدون عنوان';
    videoViews.textContent = `${video.views || 0} 👁`;
    channelName.textContent = video.userName || 'مستخدم';
    channelAvatar.textContent = video.userName ? video.userName.charAt(0) : 'U';
    channelSubs.textContent = `${video.subscribers || '0'} مشترك`;
    videoDescription.textContent = video.description || 'لا يوجد وصف';
    likeCount.textContent = video.likes || 0;
    dislikeCount.textContent = video.dislikes || 0;

    const isLiked = currentUser && userLikedVideos.includes(video.id);
    const isDisliked = currentUser && video.dislikesBy && video.dislikesBy[currentUser.uid];
    const isSubscribed = currentUser && userSubscriptions.includes(video.userId);

    likeBtn.classList.toggle('active', isLiked);
    dislikeBtn.classList.toggle('active', isDisliked);
    subscribeBtn.classList.toggle('subscribed', isSubscribed);
    subscribeBtn.textContent = isSubscribed ? 'مشترك' : 'اشتراك';

    // إظهار نافذة المشغل أولاً قبل تشغيل الفيديو
    if (!fastMode) {
        videoIframeContainer.classList.add('loading');
        videoPlayer.style.display = 'block';
        setTimeout(() => videoPlayer.classList.add('show'), 10);
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleEscapeKey);
    }

    // التبديل بين مشغل كلاوديناري (video) ومشغل يوتيوب (iframe)
 const isCloudinary = video.platform === 'cloudinary' || (video.url && video.url.includes('cloudinary.com'));

    if (isCloudinary && cloudinaryPlayer) {
        // إيقاف يوتيوب تماماً
        videoIframe.src = 'about:blank';
        videoIframe.style.display = 'none';

        // تشغيل كلاوديناري مع إمكانية الكتم والتحكم الكامل
        cloudinaryPlayer.style.display = 'block';
        cloudinaryPlayer.src = video.url;
        cloudinaryPlayer.muted = false;
        cloudinaryPlayer.onloadeddata = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.onerror = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.play().catch(() => {});
    } else {
        // إيقاف كلاوديناري تماماً
        if (cloudinaryPlayer) {
            cloudinaryPlayer.pause();
            cloudinaryPlayer.muted = true;
            cloudinaryPlayer.src = '';
            cloudinaryPlayer.style.display = 'none';
        }

        // تشغيل يوتيوب
        videoIframe.style.display = 'block';
        videoIframe.src = getVideoEmbedUrl(video) || 'about:blank';
        videoIframe.onload = () => videoIframeContainer.classList.remove('loading');
        videoIframe.onerror = () => videoIframeContainer.classList.remove('loading');
    }

    // تحديث المشاهدات وتسجيل السجل
    if (video.id) {

        const viewsRef = database.ref(
            `videos/${video.id}/views`
        );

        viewsRef.transaction(
            currentViews => {
                return (Number(currentViews) || 0) + 1;
            },
            (error, committed, snapshot) => {

                if (error) {
                    console.error('❌ خطأ تحديث المشاهدات:', error);
                    return;
                }

                if (!committed) return;

                const newViews = Number(snapshot.val()) || 0;

                video.views = newViews;

                if (videoViews) {
                    videoViews.textContent = `${newViews} 👁`;
                }
            }
        );

        // تسجيل سجل المشاهدة
        if (!fastMode && currentUser) {
            database.ref(
                `users/${currentUser.uid}/history/${video.id}`
            ).set({
                watchedAt: Date.now()
            }).catch(error => {
                console.error('خطأ في حفظ سجل المشاهدة:', error);
            });
        }
    }

    // تحميل الفيديوهات المقترحة والتعليقات
    loadSuggestedVideos(video.id);
    loadComments(video.id);

    if (fastMode) {
        const videoContent = document.querySelector(
            '.video-player-content'
        );

        if (videoContent) {
            videoContent.scrollTop = 0;
        }
    }

}
   

 
 function getVideoEmbedUrl(video) {
    if (!video) return 'about:blank';

    if (video.platform === 'youtube' && video.videoId) {
        return `https://www.youtube.com/embed/${video.videoId}?autoplay=1&enablejsapi=1`;
    }

    if (video.platform === 'cloudinary' && video.url) {
        return video.url;
    }

    if (video.url) {
        const url = video.url;
        let id = null;

        if (url.includes('youtu.be/')) {
            id = url.split('youtu.be/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/shorts/')) {
            id = url.split('youtube.com/shorts/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/embed/')) {
            id = url.split('youtube.com/embed/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com')) {
            id = url.split('v=')[1]?.split(/[?&#]/)[0];
            if (!id) return url; // youtube.com but no recognizable video id
        }

        if (id) {
            return `https://www.youtube.com/embed/${id}?autoplay=1&enablejsapi=1`;
        }
        return url;
    }

    return 'about:blank';
}
        function updateVideoPlayerData(video) {
            
             
            loadSuggestedVideos(video.id);
            loadComments(video.id);

            setTimeout(() => preloadNextVideos(), 1000);
        }

        function incrementVideoViews(videoId) {
            if (videoId) {
                const newViews = (videos.find(v => v.id === videoId)?.views || 0) + 1;
                database.ref('videos/' + videoId).update({
                    views: newViews
                });
            }
        }

       

        function loadComments(videoId) {
            const commentsList = document.getElementById('commentsList');
            if (!commentsList || !videoId) return;

            commentsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التعليقات...</p></div>';

            database.ref('comments/' + videoId).orderByChild('createdAt').limitToLast(20)
                .once('value')
                .then((snapshot) => {
                    commentsList.innerHTML = '';

                    if (!snapshot.exists()) {
                        commentsList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-comment-slash"></i>
                        <h3>لا توجد تعليقات</h3>
                        <p>كن أول من يعلق على هذا الفيديو</p>
                    </div>
                `;
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const comment = childSnapshot.val();
                        const commentElement = createCommentElement(comment);
                        commentsList.appendChild(commentElement);
                    });
                })
                .catch((error) => {
                    console.error('Error loading comments:', error);
                    commentsList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل التعليقات</h3>
                </div>
            `;
                });
        }

        function createCommentElement(comment) {
    const commentDiv = document.createElement('div');
    commentDiv.className = 'comment';

    const canDelete = canDeleteComment(comment);
    const isAdminComment = isAdmin();

    // التحقق من وجود صورة للمعلّق (أو أخذ صورتك فوراً إذا كان التعليق لك)
    const isCurrentUser = typeof currentUser !== 'undefined' && currentUser && comment.userId === currentUser.uid;
    const headerImg = document.getElementById('headerAvatarImage');
    const currentUserAvatar = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const avatarUrl = comment.userAvatar || comment.avatar || (isCurrentUser ? currentUserAvatar : null);
    const fallbackLetter = comment.userName ? comment.userName.charAt(0).toUpperCase() : 'U';

    const avatarContent = avatarUrl
        ? `<img src="${avatarUrl}" alt="${comment.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : fallbackLetter;

    commentDiv.innerHTML = `
        <div class="comment-avatar" data-user-id="${comment.userId || ''}">${avatarContent}</div>
        <div class="comment-content">
            <div class="comment-header">
                <div class="comment-author">${comment.userName || 'مستخدم'} 
                    ${isAdminComment ? '<span style="color: #ff4757; margin-right: 5px;"><i class="fas fa-crown"></i></span>' : ''}
                </div>
                <div class="comment-time">${formatDate(comment.createdAt)}</div>
            </div>
            <div class="comment-text">${comment.text}</div>
            <div class="comment-actions">
                <button class="comment-action" onclick="likeComment('${comment.id}')">
                    <i class="far fa-thumbs-up"></i> أعجبني
                </button>
                <button class="comment-action" onclick="replyToComment('${comment.id}')">
                    رد
                </button>
            </div>
        </div>
        ${canDelete ? `
        <button class="delete-comment-btn" onclick="deleteComment('${comment.id}')" title="${isAdmin() ? 'حذف كمدير' : 'حذف التعليق'}">
            <i class="fas fa-times"></i>
        </button>
        ` : ''}
    `;

    return commentDiv;
}


        function addComment() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تعليق', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const commentInput = document.getElementById('commentInput');
            const text = commentInput.value.trim();

            if (!text) {
                showGlobalMessage('يرجى كتابة تعليق', 'error');
                return;
            }

            const commentId = database.ref().child('comments').push().key;
            const comment = {
                id: commentId,
                videoId: currentPlayingVideo.id,
                userId: currentUser.uid,
                userName: currentUser.displayName || 'مستخدم',
                text: text,
                createdAt: new Date().toISOString(),
                likes: 0
            };

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).set(comment)
                .then(() => {
                    commentInput.value = '';
                    loadComments(currentPlayingVideo.id);

                    if (currentPlayingVideo.userId !== currentUser.uid) {
                        sendNotification(
                            currentPlayingVideo.userId,
                            'comment',
                            `${currentUser.displayName} علق على فيديوك "${currentPlayingVideo.title}"`,
                            currentPlayingVideo.id
                        );
                    }
                })
                .catch((error) => {
                    console.error('Error adding comment:', error);
                    showGlobalMessage('حدث خطأ في إضافة التعليق', 'error');
                });
        }

function toggleComments() {
    const content = document.getElementById('commentsContent');
    const button = document.getElementById('commentsToggleBtn');

    if (!content || !button) return;

    const isHidden = !content.hidden;

    content.hidden = isHidden;

    button.textContent = isHidden ? 'إظهار' : 'إخفاء';

    button.setAttribute(
        'aria-expanded',
        String(!isHidden)
    );
}

        function showVideoInfo(videoId) {
            if (!isAdmin()) return;

            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const videoInfo = `
        معلومات الفيديو:
        - المعرف: ${video.id}
        - العنوان: ${video.title}
        - المستخدم: ${video.userName} (${video.userId})
        - المشاهدات: ${video.views || 0}
        - الإعجابات: ${video.likes || 0}
        - تاريخ الإضافة: ${new Date(video.createdAt).toLocaleString()}
    `;

            alert(videoInfo);
        }

function createVideoCard(video) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card';
    videoCard.setAttribute('data-video-id', String(video.id));

    const activeUser = auth.currentUser || currentUser;
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const adminUser = typeof isAdmin === 'function' ? isAdmin() : false;
    const canDelete = isOwner || adminUser;

    const isLiked = activeUser && Array.isArray(userLikedVideos) && userLikedVideos.includes(video.id);
    const defaultThumb = 'https://placehold.co';

    // تحديد صورة صاحب القناة (من بيانات الفيديو أو من صورة الهيدر إذا كان الفيديو لك)
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    videoCard.innerHTML = `
        <div class="video-thumbnail" style="position: relative; overflow: hidden;">
            <img class="thumb-img" src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}" 
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
             <div class="suggested-duration">${video.duration || '--:--'}</div>
            <div class="video-play-overlay">
                <button class="play-card-btn" onclick="event.stopPropagation(); playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
            </div>
            ${canDelete ? `
            <div class="video-actions-menu">
                <button class="video-action-btn" onclick="event.stopPropagation(); deleteVideo('${video.id}')" title="حذف الفيديو">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ` : ''}
        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span>${video.views || 0} 👁</span>
                    <span>•</span>
                    <span>${typeof formatDate === 'function' ? formatDate(video.createdAt) : ''}</span>
                    ${isLiked ? '<span>•</span><span><i class="fas fa-thumbs-up" style="color: var(--primary-color);"></i></span>' : ''}
                </div>
            </div>
        </div>
    `;

    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });

    return videoCard;
}

(function setupVideoCardAvatars() {

    // ذاكرة مؤقتة لصور القنوات
    const cache = window.publicAvatarCache ||
        (window.publicAvatarCache = new Map());

    async function updateCardAvatar(card) {
        if (!card || !card.isConnected) return;

        const avatar = card.querySelector('.channel-avatar');
        if (!avatar) return;

        const userId = avatar.dataset.userId;
        if (!userId) return;

        try {
            let request = cache.get(userId);

            if (!request) {
                request = database
                    .ref(`publicProfiles/${userId}/avatar`)
                    .once('value')
                    .then(snapshot => snapshot.val() || '')
                    .catch(error => {
                        cache.delete(userId);
                        throw error;
                    });

                cache.set(userId, request);
            }

            const imageUrl = await request;

            if (!imageUrl || !card.isConnected) return;

            const currentAvatar = card.querySelector('.channel-avatar');

            if (!currentAvatar) return;

            // إنشاء الصورة دون التأثير على البطاقة
            const img = new Image();

            img.alt = 'صورة صاحب القناة';

            img.onload = () => {
                if (!card.isConnected) return;

                const target = card.querySelector('.channel-avatar');

                if (target && target.dataset.userId === userId) {
                    target.replaceChildren(img);
                }
            };

            img.src = imageUrl;

        } catch (error) {
            console.warn('تعذر تحميل صورة صاحب الفيديو:', userId, error);
        }
    }

    function scanCards(root) {
        if (!root) return;

        if (root.nodeType === 1 && root.matches('.video-card')) {
            updateCardAvatar(root);
        }

        if (root.querySelectorAll) {
            root.querySelectorAll('.video-card').forEach(updateCardAvatar);
        }
    }

    // مراقبة إنشاء بطاقات الفيديو الجديدة
    if (window.videoCardAvatarObserver) {
        window.videoCardAvatarObserver.disconnect();
    }

    window.videoCardAvatarObserver = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(scanCards);
        });
    });

    window.videoCardAvatarObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    // تحديث البطاقات الموجودة مسبقاً
    document.querySelectorAll('.video-card').forEach(updateCardAvatar);

    console.log('✅ تم تفعيل تحديث صور أصحاب الفيديوهات');

})();


function updateVideoDuration(videoId, formattedDuration) {
    if (
        !videoId ||
        !formattedDuration ||
        formattedDuration === '--:--' ||
        formattedDuration === '0:00'
    ) return;

    const id = String(videoId);

    // تحديث بيانات الفيديو
    const videoObj = Array.isArray(videos)
        ? videos.find(v => String(v.id) === id)
        : null;

    if (videoObj) {
        videoObj.duration = formattedDuration;
    }

    // تحديث البطاقة العادية والمقترحة
    document.querySelectorAll(
        '.video-card[data-video-id], .suggested-video[data-video-id]'
    ).forEach(card => {

        if (String(card.dataset.videoId) !== id) return;

        const durationEl = card.querySelector(
            '.video-duration, .suggested-duration'
        );

        if (durationEl) {
            durationEl.textContent = formattedDuration;
        }
    });

    console.log('✅ تم تحديث المدة:', id, formattedDuration);
}


function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach(v => {
        v.pause();
        v.muted = true;
        v.src = '';
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach(el => el.remove());
}


        function showVideoActions(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const isAdminUser = isAdmin();
            const isOwner = currentUser && video.userId === currentUser.uid;

            let message = '';
            if (isAdminUser && !isOwner) {
                message = 'حذف فيديو كمدير';
            } else if (isOwner) {
                message = 'حذف فيديو';
            } else {
                return;
            }

            if (confirm(`${message} - "${video.title}"`)) {
                deleteVideo(videoId);
            }
        }

        function likeComment(commentId) {

            showGlobalMessage('تم الإعجاب بالتعليق', 'success');
        }

        function replyToComment(commentId) {

            showGlobalMessage('سيتم تفعيل خاصية الرد قريباً', 'info');
        }


        function handleEscapeKey(e) {
            if (e.key === 'Escape') {
                closeVideoPlayer();
            }
        }

        function deleteComment(commentId) {
            if (!currentPlayingVideo) return;

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).once('value')
                .then((snapshot) => {
                    if (!snapshot.exists()) {
                        showGlobalMessage('التعليق غير موجود', 'error');
                        return;
                    }

                    const comment = snapshot.val();

                    if (!canDeleteComment(comment)) {
                        showGlobalMessage('ليس لديك صلاحية حذف هذا التعليق', 'error');
                        return;
                    }

                    const isAdminUser = isAdmin();
                    const isOwner = comment.userId === currentUser.uid;

                    let message = 'هل أنت متأكد من حذف هذا التعليق؟';
                    if (isAdminUser && !isOwner) {
                        message = 'حذف التعليق كمدير - هل أنت متأكد؟';
                    }

                    if (!confirm(message)) {
                        return;
                    }

                    return database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove();
                })
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('Error deleting comment:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function toggleSubscribe() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول للاشتراك في القنوات', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const userSubsRef = database.ref('users/' + currentUser.uid + '/subscriptions');
            const isSubscribed = userSubscriptions.includes(currentPlayingVideo.userId);
            const subscribeBtn = document.getElementById('subscribeBtn');

            if (isSubscribed) {

                subscribeBtn.classList.remove('subscribed');
                subscribeBtn.textContent = 'اشتراك';
                subscribeBtn.style.background = 'var(--primary-color)';

                userSubsRef.transaction((subs) => {
                    if (subs) {
                        const index = subs.indexOf(currentPlayingVideo.userId);
                        if (index > -1) {
                            subs.splice(index, 1);
                        }
                    }
                    return subs;
                }).then(() => {

                    const index = userSubscriptions.indexOf(currentPlayingVideo.userId);
                    if (index > -1) {
                        userSubscriptions.splice(index, 1);
                    }
                    showGlobalMessage('تم إلغاء الاشتراك', 'info');
                });

            } else {

                subscribeBtn.classList.add('subscribed');
                subscribeBtn.textContent = 'مشترك';
                subscribeBtn.style.background = '#606060';

                userSubsRef.transaction((subs) => {
                    if (!subs) {
                        subs = [];
                    }
                    if (!subs.includes(currentPlayingVideo.userId)) {
                        subs.push(currentPlayingVideo.userId);
                    }
                    return subs;
                }).then(() => {

                    if (!userSubscriptions.includes(currentPlayingVideo.userId)) {
                        userSubscriptions.push(currentPlayingVideo.userId);
                    }
                    showGlobalMessage('تم الاشتراك في القناة', 'success');
                });
            }
        }

        function updateLikeCounter(videoId, newCount) {
            if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                const likeCount = document.getElementById('likeCount');
                if (likeCount) {
                    likeCount.textContent = newCount;
                }
            }

            const videoCard = document.querySelector(`[data-video-id="${videoId}"]`);
            if (videoCard) {
                const metaElement = videoCard.querySelector('.video-meta');
                if (metaElement) {


                }
            }
        }

        function setupRealtimeListeners() {

            database.ref('videos').on('child_changed', (snapshot) => {
                const videoData = snapshot.val();
                updateLikeCounter(snapshot.key, videoData.likes || 0);
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            setupRealtimeListeners();
        });

        function sendNotification(userId, type, message, videoId) {
            const notificationId = database.ref().child('notifications').push().key;
            const notification = {
                id: notificationId,
                userId: userId,
                type: type,
                message: message,
                videoId: videoId,
                read: false,
                createdAt: new Date().toISOString()
            };

            database.ref('notifications/' + userId + '/' + notificationId).set(notification);
        }

        function loadNotifications() {
            if (!currentUser) return;

            const notificationsList = document.getElementById('notificationsList');
            if (!notificationsList) return;

            notificationsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التنبيهات...</p></div>';

            database.ref('notifications/' + currentUser.uid).orderByChild('createdAt').limitToLast(10)
                .once('value')
                .then((snapshot) => {
                    notificationsList.innerHTML = '';
                    unreadNotificationsCount = 0;

                    if (!snapshot.exists()) {
                        notificationsList.innerHTML = `
                            <div class="empty-state">
                                <i class="fas fa-bell-slash"></i>
                                <h3>لا توجد تنبيهات</h3>
                            </div>
                        `;
                        updateNotificationBadge();
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const notification = childSnapshot.val();
                        if (!notification.read) {
                            unreadNotificationsCount++;
                        }
                        const notificationElement = createNotificationElement(notification);
                        notificationsList.appendChild(notificationElement);
                    });

                    updateNotificationBadge();
                })
                .catch((error) => {
                    console.error('Error loading notifications:', error);
                    notificationsList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-exclamation-triangle"></i>
                            <h3>حدث خطأ في تحميل التنبيهات</h3>
                        </div>
                    `;
                });
        }

        function updateNotificationBadge() {
            const badge = document.getElementById('notificationBadge');
            if (badge) {
                if (unreadNotificationsCount > 0) {
                    badge.textContent = unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount;
                    badge.style.display = 'flex';
                } else {
                    badge.style.display = 'none';
                }
            }
        }

        function createNotificationElement(notification) {
            const notificationDiv = document.createElement('div');
            notificationDiv.className = `notification ${notification.read ? '' : 'unread'}`;

            const icon = notification.type === 'like' ? 'fa-thumbs-up' :
                notification.type === 'comment' ? 'fa-comment' : 'fa-bell';

            notificationDiv.innerHTML = `
                <div class="notification-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-text">${notification.message}</div>
                    <div class="notification-time">${formatDate(notification.createdAt)}</div>
                </div>
                <button class="delete-notification-btn" onclick="event.stopPropagation(); deleteNotification('${notification.id}')">
                    <i class="fas fa-times"></i>
                </button>
            `;

            notificationDiv.addEventListener('click', () => {

                database.ref('notifications/' + currentUser.uid + '/' + notification.id).update({
                    read: true
                });

                if (notification.videoId) {
                    playVideo(notification.videoId);
                    closeNotifications();
                }
            });

            return notificationDiv;
        }

        function deleteNotification(notificationId) {
            if (!currentUser) return;

            database.ref('notifications/' + currentUser.uid + '/' + notificationId).remove()
                .then(() => {
                    loadNotifications();
                })
                .catch((error) => {
                    console.error('Error deleting notification:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيه', 'error');
                });
        }

        function clearAllNotifications() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع التنبيهات؟')) {
                return;
            }

            database.ref('notifications/' + currentUser.uid).remove()
                .then(() => {
                    loadNotifications();
                    showGlobalMessage('تم حذف جميع التنبيهات', 'success');
                })
                .catch((error) => {
                    console.error('Error clearing notifications:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيهات', 'error');
                });
        }

        function toggleNotifications() {
            const modal = document.getElementById('notificationsModal');
            if (modal.style.display === 'block') {
                closeNotifications();
            } else {
                if (currentUser) {
                    loadNotifications();
                    modal.style.display = 'block';
                    setTimeout(() => {
                        document.addEventListener('click', closeNotificationsOnClickOutside);
                    }, 100);
                } else {
                    showGlobalMessage('يجب تسجيل الدخول لعرض التنبيهات', 'error');
                }
            }
        }

        function closeNotifications() {
            const modal = document.getElementById('notificationsModal');
            modal.style.display = 'none';
            document.removeEventListener('click', closeNotificationsOnClickOutside);
        }

        function closeNotificationsOnClickOutside(event) {
            const modal = document.getElementById('notificationsModal');
            const bellBtn = document.querySelector('.fa-bell').closest('.icon-btn');

            if (modal && !modal.contains(event.target) && !bellBtn.contains(event.target)) {
                closeNotifications();
            }
        }

        function showAddVideoModal() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة فيديو', 'error');
                return;
            }

            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'block';
        }

        function closeAddVideoModal() {
            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'none';
            document.getElementById('addVideoMessage').innerHTML = '';
            document.getElementById('videoUrl').value = '';
            document.getElementById('videoTitle').value = '';
            document.getElementById('videoDescription').value = '';
        }

        async function addVideo() {
    // 1) التحقق من تسجيل الدخول
    if (typeof currentUser === 'undefined' || !currentUser) {
        showMessage('addVideoMessage', 'يجب تسجيل الدخول لإضافة فيديو', 'error');
        return;
    }

    // 2) قراءة الحقول بأمان
    const source = document.querySelector('input[name="videoSource"]:checked')?.value || 'youtube';
    const titleInput = document.querySelector('#addVideoModal #videoTitle') || document.getElementById('videoTitle');
    const title = (titleInput?.value ?? '').toString().trim();
    const description = (document.getElementById('videoDescription')?.value ?? '').toString().trim();
    const category = document.getElementById('videoCategory')?.value || 'general';

    if (!title) {
        showMessage('addVideoMessage', 'يرجى إدخال عنوان الفيديو', 'error');
        return;
    }

    // 3) تعطيل الزر
    const addBtn = document.querySelector('#addVideoModal .btn-primary');
    if (!addBtn) {
        showMessage('addVideoMessage', 'تعذر العثور على زر الإضافة', 'error');
        return;
    }
    const originalText = addBtn.innerHTML;
    addBtn.disabled = true;

    try {
        // 4) البيانات الأساسية
        let videoData = {
            title,
            description,
            userId: currentUser.uid,
            userName: currentUser.displayName || 'مستخدم',
            views: 0,
            likes: 0,
            dislikes: 0,
            category,
            createdAt: new Date().toISOString(),
            duration: '--:--'
        };

        // 5) حسب المصدر
        if (source === 'youtube') {
            const url = (document.getElementById('videoUrl')?.value ?? '').trim();
            if (!url) throw new Error('يرجى إدخال رابط YouTube');

            const ytMatch = url.match(
                /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
            );
            const videoId = ytMatch ? ytMatch[1] : null;
            if (!videoId) throw new Error('رابط YouTube غير صالح');

            videoData = {
                ...videoData,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                videoId,
                platform: 'youtube',
                thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
            };

        } else { // Cloudinary
            const fileInput = document.getElementById('videoFileInput');
            const file = fileInput?.files?.[0];
            if (!file) throw new Error('يرجى اختيار ملف فيديو');
            if (!file.type.startsWith('video/')) throw new Error('الملف المختار ليس فيديو');

            const progressEl = document.getElementById('videoUploadProgress');
            addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الرفع...';
            showMessage('addVideoMessage', 'جاري رفع الفيديو إلى Cloudinary...', 'info');

           const result = await uploadToCloudinary(
    file,
    'video',
    (percent) => {
        if (progressEl) progressEl.textContent = `نسبة الرفع: ${percent}%`;
        addBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${percent}%`;
    }
);
            const durationText = result.duration
                ? `${Math.floor(result.duration / 60)}:${String(Math.floor(result.duration % 60)).padStart(2, '0')}`
                : '--:--';

            videoData = {
                ...videoData,
                url: result.secureUrl,
                videoId: result.publicId,
                platform: 'cloudinary',
                thumbnail: result.thumbnail,
                resourceType: 'video',
                duration: durationText
            };
        }

        // 6) الحفظ في قاعدة البيانات
        const videoRef = database.ref('videos').push();
        await videoRef.set(videoData);

        // 7) نجاح
        showMessage('addVideoMessage', 'تم رفع وإضافة الفيديو بنجاح!', 'success');
        setTimeout(() => {
            const progressEl = document.getElementById('videoUploadProgress');
            if (progressEl) progressEl.textContent = '';
            if (typeof closeAddVideoModal === 'function') closeAddVideoModal();
            if (typeof loadVideos === 'function') loadVideos();
        }, 1500);

    } catch (error) {
        console.error('❌ خطأ في إضافة الفيديو:', error);
        showMessage('addVideoMessage', error.message || 'حدث خطأ في إضافة الفيديو', 'error');
    } finally {
        addBtn.innerHTML = originalText;
        addBtn.disabled = false;
    }
}

        function deleteVideo(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            if (!canDeleteVideo(video)) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            const message = isAdmin() && currentUser.uid !== video.userId ?
                'هل أنت متأكد من حذف هذا الفيديو كمدير؟' :
                'هل أنت متأكد من حذف هذا الفيديو؟';

            if (!confirm(message)) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function deleteAllMyVideos() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع فيديوهاتك؟ لا يمكن التراجع عن هذا الإجراء.')) {
                return;
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);

            if (userVideos.length === 0) {
                showGlobalMessage('لا توجد فيديوهات لحذفها', 'info');
                return;
            }

            let deletePromises = userVideos.map(video =>
                database.ref('videos/' + video.id).remove()
            );

            Promise.all(deletePromises)
                .then(() => {
                    showGlobalMessage('تم حذف جميع فيديوهاتك بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && userVideos.some(v => v.id === currentPlayingVideo.id)) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('Error deleting all videos:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديوهات', 'error');
                });
        }

        function showLikedVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الفيديوهات المعجبة', 'error');
                return;
            }

            showPage('liked-videos-page');
            const grid = document.getElementById('likedVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const likedVideos = videos.filter(video => userLikedVideos.includes(video.id));

            if (likedVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-thumbs-up"></i>
                        <h3>لا توجد فيديوهات معجبة</h3>
                        <p>سيظهر هنا الفيديوهات التي تعجب بها</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            likedVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showMyVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض فيديوهاتك', 'error');
                return;
            }

            showPage('my-videos-page');
            const grid = document.getElementById('myVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const myVideos = videos.filter(video => video.userId === currentUser.uid);

            if (myVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>يمكنك إضافة فيديوهات جديدة باستخدام زر الكاميرا</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            myVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showProfile() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الملف الشخصي', 'error');
                return;
            }

            showPage('profile-page');

            document.getElementById('profileName').textContent = currentUser.displayName || 'مستخدم';
            document.getElementById('profileEmail').textContent = currentUser.email;

            const profileAvatar = document.getElementById('profileAvatarImage');
            const profileAvatarIcon = document.querySelector('#profileAvatar i');

            if (currentUser.photoURL) {
                profileAvatar.src = currentUser.photoURL;
                profileAvatar.style.display = 'block';
                profileAvatarIcon.style.display = 'none';
            } else {
                profileAvatar.style.display = 'none';
                profileAvatarIcon.style.display = 'block';
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);
            document.getElementById('videosCount').textContent = userVideos.length;

            let totalLikes = 0;
            userVideos.forEach(video => {
                totalLikes += video.likes || 0;
            });
            document.getElementById('likesCount').textContent = totalLikes;

            document.getElementById('subscribersCount').textContent = '0';
        }

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
}
        function setActiveSidebarItem(element) {
            document.querySelectorAll('.sidebar-item').forEach(item => {
                item.classList.remove('active');
            });
            element.classList.add('active');
        }

        

         
       
        function formatDate(dateString) {
    if (!dateString) return 'Unknown date';

    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;

    const weeks = Math.floor(diffDays / 7);
    if (diffDays < 30) return `${weeks} week${weeks > 1 ? 's' : ''} ago`;

    const months = Math.floor(diffDays / 30);
    if (diffDays < 365) return `${months} month${months > 1 ? 's' : ''} ago`;

    const years = Math.floor(diffDays / 365);
    return `${years} year${years > 1 ? 's' : ''} ago`;
}


       function showPage(pageId) {
    console.log('🔄 جاري إظهار الصفحة:', pageId);

       const allPages = [
        'home-page',
        'trending-page',
        'subscriptions-page',
        'Maktaba-page',           
        'history-page',
        'watch-later-page',
        'profile-page',
        'liked-videos-page',
        'my-videos-page',
        'login-page',
        'register-page'
    ];


    allPages.forEach(page => {
        const pageElement = document.getElementById(page);
        if (pageElement) {
            pageElement.style.display = 'none';
            pageElement.classList.remove('active');
            console.log('👻 أخفيت:', page);
        }
    });

    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.style.display = 'block';
        targetPage.classList.add('active');
        console.log('🎯 أظهرت:', pageId);

        if (pageId !== 'login-page' && pageId !== 'register-page') {
            const mainContent = document.getElementById('mainContent');
            if (mainContent) {
                mainContent.style.display = 'block';
            }
        }
    }

    if (typeof closeUserDropdown === 'function') closeUserDropdown();
    if (typeof closeNotifications === 'function') closeNotifications();
}


        function toggleSidebar() {
            const sidebar = document.getElementById('sidebar');
            const mainContent = document.getElementById('mainContent');

            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('expanded');
        }

      function closeVideoPlayer() {
    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');

    if (cloudinaryPlayer) {
        cloudinaryPlayer.pause();
        cloudinaryPlayer.muted = true;
        cloudinaryPlayer.src = '';
    }

    if (videoIframe) {
        videoIframe.src = 'about:blank';
    }

    videoPlayer.classList.remove('show');

    setTimeout(() => {
        videoPlayer.style.display = 'none';
        document.body.style.overflow = 'auto';
        currentPlayingVideo = null;
        document.removeEventListener('keydown', handleEscapeKey);
    }, 300);
}



        function toggleUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                if (dropdown.style.display === 'block') {
                    dropdown.style.display = 'none';
                } else {
                    dropdown.style.display = 'block';

                    setTimeout(() => {
                        document.addEventListener('click', closeDropdownOnClickOutside);
                    }, 100);
                }
            }
        }

        function closeDropdownOnClickOutside(event) {
            const dropdown = document.getElementById('userDropdown');
            const avatar = document.querySelector('.user-avatar');

            if (dropdown && !dropdown.contains(event.target) && !avatar.contains(event.target)) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeAllDropdowns(event) {
            closeUserDropdown();
            closeNotifications();
        }

      
async function loginUser() {
    const msgBox = document.getElementById('loginMessage');
    
    try {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            if (typeof showMessage === 'function') {
                showMessage('loginMessage', 'يرجى ملء جميع الحقول المطلوبة', 'error');
            } else if (msgBox) {
                msgBox.style.display = 'block';
                msgBox.innerText = 'يرجى ملء جميع الحقول المطلوبة';
            }
            return;
        }

        // التحقق من وجود Firebase
        if (typeof auth === 'undefined') {
            throw new Error('متغير auth غير معرّف! تأكد من تهيئة Firebase قبل هذا الكود.');
        }

        const loginBtn = document.getElementById('loginBtn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري تسجيل الدخول...';
        loginBtn.disabled = true;

        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        if (typeof database !== 'undefined') {
            await database.ref('users/' + user.uid).update({
                lastLogin: new Date().toISOString()
            });
        }

        showMessage('loginMessage', 'تم تسجيل الدخول بنجاح!', 'success');

        setTimeout(() => {
            showPage('home-page');
        }, 1500);

    } catch (error) {
        // إظهار الخطأ الحقيقي مباشرة على الشاشة
        if (msgBox) {
            msgBox.style.display = 'block';
            msgBox.style.color = 'red';
            msgBox.innerText = 'السبب التقني: ' + (error.code || '') + ' - ' + error.message;
        } else {
            alert('خطأ: ' + error.message);
        }
    } finally {
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn) {
            loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> تسجيل الدخول';
            loginBtn.disabled = false;
        }
    }
}

        function logout() {
            auth.signOut()
                .then(() => {
                    showGlobalMessage('تم تسجيل الخروج بنجاح', 'success');
                    showPage('home-page');
                })
                .catch((error) => {
                    console.error('❌ خطأ في تسجيل الخروج:', error);
                    showGlobalMessage('حدث خطأ أثناء تسجيل الخروج', 'error');
                });
        }

        function updateUI() {
            const isLoggedIn = !!currentUser;

            document.getElementById('loginDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('registerDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('profileDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('myVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('likedVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('logoutDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.querySelector('.user-dropdown-divider').style.display = isLoggedIn ? 'block' : 'none';

            if (isAdmin()) {
                const userAvatar = document.querySelector('.user-avatar');
                userAvatar.style.border = '2px solid #ff4757';
                userAvatar.title = 'مدير النظام';

                const adminItem = document.getElementById('adminDropdownBtn') || createAdminDropdownItem();
                adminItem.style.display = 'block';
            }

            updateHeaderAvatar();
        }

        function createAdminDropdownItem() {
            const adminItem = document.createElement('div');
            adminItem.id = 'adminDropdownBtn';
            adminItem.className = 'user-dropdown-item';
            adminItem.innerHTML = `
        <i class="fas fa-crown" style="color: #ff4757;"></i>
        <span style="color: #ff4757;">لوحة المدير</span>
    `;
            adminItem.onclick = () => {
                showAdminPanel();
                closeUserDropdown();
            };

            const dropdown = document.getElementById('userDropdown');
            dropdown.insertBefore(adminItem, dropdown.firstChild);

            return adminItem;
        }

        function updateHeaderAvatar() {
            const avatarIcon = document.getElementById('headerAvatarIcon');
            const avatarImage = document.getElementById('headerAvatarImage');

            if (currentUser && currentUser.photoURL) {
                avatarImage.src = currentUser.photoURL;
                avatarImage.style.display = 'block';
                avatarIcon.style.display = 'none';
            } else {
                avatarImage.style.display = 'none';
                avatarIcon.style.display = 'block';
            }
        }

        function validateEmail(email) {
            const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return re.test(email);
        }

        function adminDeleteComment(commentId) {
            if (!isAdmin() || !currentPlayingVideo) return;

            if (!confirm('هل أنت متأكد من حذف هذا التعليق كمدير؟')) {
                return;
            }

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح كمدير', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف التعليق:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function showAdminPanel() {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية الوصول إلى لوحة المدير', 'error');
                return;
            }

            let adminPanel = document.getElementById('adminPanel');

            if (!adminPanel) {
                adminPanel = document.createElement('div');
                adminPanel.id = 'adminPanel';
                adminPanel.className = 'admin-panel';
                adminPanel.innerHTML = `
            <div class="admin-panel-content">
                <div class="admin-header">
                    <h2><i class="fas fa-crown"></i> لوحة تحكم المدير</h2>
                    <button class="close-admin-btn" onclick="closeAdminPanel()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="admin-stats">
                    <div class="stat-card">
                        <h3>${videos.length}</h3>
                        <p>إجمالي الفيديوهات</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalUsers()}</h3>
                        <p>عدد المستخدمين</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalComments()}</h3>
                        <p>إجمالي التعليقات</p>
                    </div>
                </div>
                <div class="admin-actions">
                    <button class="btn btn-danger" onclick="showAllVideosForAdmin()">
                        <i class="fas fa-video"></i> إدارة جميع الفيديوهات
                    </button>
                    <button class="btn btn-warning" onclick="showAllUsers()">
                        <i class="fas fa-users"></i> إدارة المستخدمين
                    </button>
                </div>
            </div>
        `;
                document.body.appendChild(adminPanel);
            }

            adminPanel.style.display = 'block';
        }

        function closeAdminPanel() {
            const adminPanel = document.getElementById('adminPanel');
            if (adminPanel) {
                adminPanel.style.display = 'none';
            }
        }

        function showAllVideosForAdmin() {
            closeAdminPanel();

            const adminVideosHTML = `
        <div class="admin-videos-page">
            <div class="page-header">
                <button class="back-btn" onclick="showAdminPanel()">
                    <i class="fas fa-arrow-right"></i>
                </button>
                <h2>إدارة جميع الفيديوهات</h2>
            </div>
            <div class="admin-videos-grid" id="adminVideosGrid">
                
            </div>
        </div>
    `;

            document.getElementById('mainContent').innerHTML = adminVideosHTML;
            loadAdminVideos();
        }

        function loadAdminVideos() {
            const grid = document.getElementById('adminVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            setTimeout(() => {
                grid.innerHTML = '';
                videos.forEach(video => {
                    const adminVideoCard = createAdminVideoCard(video);
                    grid.appendChild(adminVideoCard);
                });
            }, 1000);
        }

        function createAdminVideoCard(video) {
            const card = document.createElement('div');
            card.className = 'admin-video-card';
            card.innerHTML = `
        <div class="admin-video-thumbnail">
            <img src="${video.thumbnail}" alt="${video.title}">
            <div class="admin-video-overlay">
                <button class="btn btn-sm btn-primary" onclick="playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="adminDeleteVideo('${video.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
        <div class="admin-video-info">
            <h4>${video.title}</h4>
            <p>بواسطة: ${video.userName}</p>
            <p>المشاهدات: ${video.views || 0}</p>
            <p>الإعجابات: ${video.likes || 0}</p>
            <small>${formatDate(video.createdAt)}</small>
        </div>
    `;
            return card;
        }

        function adminDeleteVideo(videoId) {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            if (!confirm('هل أنت متأكد من حذف هذا الفيديو كمدير؟')) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح كمدير', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function getTotalUsers() {

            return 'N/A';
        }

        function getTotalComments() {
            let total = 0;
            videos.forEach(video => {

                total += video.commentsCount || 0;
            });
            return total;
        }

        function setupAvatarUpload() {

            document.getElementById('profileAvatarFileInput').addEventListener('change', handleProfileAvatarUpload);

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);
        }

        function handleAvatarUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                showMessage('registerMessage', 'يرجى اختيار ملف صورة فقط', 'error');
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                showMessage('registerMessage', 'حجم الصورة يجب أن يكون أقل من 2MB', 'error');
                return;
            }

            selectedAvatarFile = file;

            const reader = new FileReader();
            reader.onload = function(e) {
                const preview = document.getElementById('avatarPreviewImage');
                const icon = document.querySelector('#avatarPreview i');

                preview.src = e.target.result;
                preview.style.display = 'block';
                if (icon) icon.style.display = 'none';
            };
            reader.readAsDataURL(file);
        }

 async function handleProfileAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showGlobalMessage('يرجى اختيار ملف صورة فقط', 'error');
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showGlobalMessage('حجم الصورة يجب أن يكون أقل من 5MB', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.getElementById('profileAvatarImage');
        const icon = document.querySelector('#profileAvatar i');
        if (preview) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        }
        if (icon) icon.style.display = 'none';
    };
    reader.readAsDataURL(file);

    try {
        showGlobalMessage('جاري رفع الصورة إلى Cloudinary...', 'info');
        const uploadResult = await uploadToCloudinary(file, 'image');
        console.log('📦 استجابة Cloudinary:', uploadResult);

        let finalAvatarUrl = null;
        if (typeof uploadResult === 'string') {
            finalAvatarUrl = uploadResult;
        } else if (uploadResult && typeof uploadResult === 'object') {
            finalAvatarUrl = uploadResult.secure_url 
                || uploadResult.url 
                || uploadResult.imageUrl 
                || uploadResult.downloadURL 
                || uploadResult.link
                || Object.values(uploadResult).find(val => typeof val === 'string' && val.startsWith('http'));
        }

        if (!finalAvatarUrl || typeof finalAvatarUrl !== 'string') {
            throw new Error('لم يتم الحصول على رابط صورة صالح من Cloudinary');
        }

        await currentUser.updateProfile({
            photoURL: finalAvatarUrl
        });
        await database.ref('users/' + currentUser.uid).update({
            avatar: finalAvatarUrl,
            updatedAt: new Date().toISOString()
        });

        if (typeof updateAvatarInUI === 'function') {
            updateAvatarInUI(finalAvatarUrl);
        }
        if (typeof updateHeaderAvatar === 'function') {
            updateHeaderAvatar();
        }

        showGlobalMessage('تم تحديث الصورة الشخصية بنجاح', 'success');
    } catch (error) {
        console.error('❌ خطأ في رفع الصورة:', error);
        showGlobalMessage('حدث خطأ في رفع الصورة، حاول مرة أخرى', 'error');
    }
}



       async function uploadToCloudinary(file, resourceType = 'video', onProgress = null) {
    if (!file) throw new Error('لم يتم اختيار ملف');
    if (resourceType === 'video' && !file.type.startsWith('video/')) {
        throw new Error('الملف المختار ليس فيديو');
    }

    const endpoint = resourceType === 'video' ? CLOUDINARY_VIDEO_URL : CLOUDINARY_IMAGE_URL;
    const preset = resourceType === 'video' ? CLOUDINARY_VIDEO_PRESET : CLOUDINARY_IMAGE_PRESET;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', preset);

    // استخدم XHR لدعم onProgress
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', endpoint, true);

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && typeof onProgress === 'function') {
                onProgress(((event.loaded / event.total) * 100).toFixed(1));
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (!data.secure_url) {
                        reject(new Error('لم يتم استلام رابط من Cloudinary'));
                        return;
                    }
                    const thumbnail = resourceType === 'video'
                        ? data.secure_url
                            .replace('/video/upload/', '/video/upload/so_2,w_640,h_360,c_fill/')
                            .replace(/\.(mp4|webm|mov|avi|mkv)$/i, '.jpg')
                        : data.secure_url;

                    resolve({
                        secureUrl: data.secure_url,
                        publicId: data.public_id,
                        duration: data.duration || 0,
                        thumbnail
                    });
                } catch (e) {
                    reject(new Error('تعذر تحليل استجابة Cloudinary'));
                }
            } else {
                let msg = `فشل الرفع إلى Cloudinary (${xhr.status})`;
                try {
                    const err = JSON.parse(xhr.responseText);
                    if (err?.error?.message) msg = err.error.message;
                } catch (_) {}
                reject(new Error(msg));
            }
        };

        xhr.onerror = () => reject(new Error('انقطع الاتصال أثناء رفع الفيديو'));
        xhr.send(formData);
    });
}
        function loadLocalAvatar() {
            if (!currentUser) return;

            const savedAvatar = localStorage.getItem(`user_avatar_${currentUser.uid}`);
            if (savedAvatar) {
                const profileAvatar = document.getElementById('profileAvatarImage');
                const headerAvatar = document.getElementById('headerAvatarImage');
                const profileAvatarIcon = document.querySelector('#profileAvatar i');
                const headerIcon = document.getElementById('headerAvatarIcon');

                if (profileAvatar) {
                    profileAvatar.src = savedAvatar;
                    profileAvatar.style.display = 'block';
                    if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
                }
                if (headerAvatar) {
                    headerAvatar.src = savedAvatar;
                    headerAvatar.style.display = 'block';
                    if (headerIcon) headerIcon.style.display = 'none';
                }
            }
        }

       async function fetchVideoInfo() {
    const url = document.getElementById('videoUrl').value.trim();
    const fetchBtn = document.getElementById('fetchInfoBtn');
    const originalText = fetchBtn.innerHTML;

    if (!url) {
        showMessage('addVideoMessage', 'يرجى إدخال رابط YouTube أولاً', 'error');
        return;
    }

    // استخراج معرف الفيديو من رابط YouTube
    let videoId = null;
    if (url.includes('youtube.com/watch?v=')) {
        videoId = url.split('v=')[1]?.split('&')[0];
    } else if (url.includes('youtu.be/')) {
        videoId = url.split('youtu.be/')[1]?.split('?')[0];
    }

    if (!videoId) {
        showMessage('addVideoMessage', 'رابط YouTube غير صالح', 'error');
        return;
    }

    try {
        // عرض حالة التحميل
        fetchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الجلب...';
        fetchBtn.disabled = true;

        // استخدام YouTube oEmbed API للحصول على المعلومات الأساسية
        const oEmbedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        
        const response = await fetch(oEmbedUrl);
        
        if (!response.ok) {
            throw new Error('لم يتم العثور على الفيديو');
        }

        const data = await response.json();
        
        // تعبئة الحقول بالمعلومات المستخرجة
        document.getElementById('videoTitle').value = data.title || '';
 document.getElementById('videoDescription').value = data.author_name ? `بواسطة: ${data.author_name}` : '';
        
        showMessage('addVideoMessage', 'تم جلب معلومات الفيديو بنجاح!', 'success');
        
    } catch (error) {
        console.error('❌ خطأ في جلب معلومات الفيديو:', error);
        
        // محاولة بديلة باستخدام iframe
        try {
            await fetchVideoInfoAlternative(videoId);
        } catch (altError) {
            showMessage('addVideoMessage', 'تعذر جلب معلومات الفيديو تلقائياً. يرجى ملء البيانات يدوياً.', 'error');
        }
    } finally {
        // إعادة تعيين حالة الزر
        fetchBtn.innerHTML = originalText;
        fetchBtn.disabled = false;
    }
}

        
        function isValidYouTubeUrl(url) {
            const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
            return youtubeRegex.test(url);
        }

        document.getElementById('videoUrl').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                fetchVideoInfo();
            }
        });
window.addEventListener('load', () => {
    setTimeout(() => {
        const searchInput = document.querySelector('.search-box input');
        if (searchInput && searchInput.value.includes('@')) {
            searchInput.value = '';
        }
    }, 150);
});

        function searchVideos() {
            const searchInput = document.querySelector('.search-box input');
            const searchTerm = searchInput.value.trim();

            if (!searchTerm) {
                showSearchMessage('يرجى إدخال كلمة للبحث', 'info');
                return;
            }

            performSearch(searchTerm);
        }

        function performSearch(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const searchBtn = document.querySelector('.search-btn');

            searchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            searchBtn.disabled = true;

            videoGrid.style.opacity = '0.5';
            videoGrid.style.transform = 'scale(0.98)';

            setTimeout(() => {
                const filteredVideos = filterVideosBySearch(searchTerm);
                displaySearchResults(filteredVideos, searchTerm);

                searchBtn.innerHTML = '<i class="fas fa-search"></i>';
                searchBtn.disabled = false;

                videoGrid.style.opacity = '1';
                videoGrid.style.transform = 'scale(1)';
            }, 800);
        }

        function filterVideosBySearch(searchTerm) {
            if (!searchTerm) return videos;

            const searchLower = searchTerm.toLowerCase();

            return videos.filter(video => {
                const title = video.title ? video.title.toLowerCase() : '';
                const description = video.description ? video.description.toLowerCase() : '';
                const channel = video.userName ? video.userName.toLowerCase() : '';
                const category = getCategoryName(video.category)?.toLowerCase() || '';

                return title.includes(searchLower) ||
                    description.includes(searchLower) ||
                    channel.includes(searchLower) ||
                    category.includes(searchLower);
            });
        }

        function displaySearchResults(filteredVideos, searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            if (categoriesBar) {
                categoriesBar.style.opacity = '0.3';
                categoriesBar.style.pointerEvents = 'none';
            }

            videoGrid.innerHTML = '';

            if (filteredVideos.length === 0) {
                showNoResultsMessage(searchTerm);
                return;
            }

            showSearchMessage(`تم العثور على ${filteredVideos.length} فيديو لكلمة "${searchTerm}"`, 'success');

            filteredVideos.forEach((video, index) => {
                const videoCard = createVideoCard(video);

                videoCard.style.animationDelay = `${index * 0.1}s`;
                videoCard.classList.add('search-result-item');

                videoGrid.appendChild(videoCard);
            });

            addShowAllButton();
        }

        function showNoResultsMessage(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');

            videoGrid.innerHTML = `
        <div class="empty-state search-empty-state">
            <i class="fas fa-search"></i>
            <h3>لا توجد نتائج للبحث</h3>
            <p>لم نتمكن من العثور على أي فيديو لكلمة "<strong>${searchTerm}</strong>"</p>
            <div class="search-suggestions">
                <p>جرب ما يلي:</p>
                <ul>
                    <li>التأكد من كتابة الكلمة بشكل صحيح</li>
                    <li>استخدام كلمات بحثية أخرى</li>
                    <li>البحث بكلمة أقل تحديداً</li>
                </ul>
            </div>
            <button class="btn btn-primary" onclick="clearSearch()">
                <i class="fas fa-times"></i> مسح البحث
            </button>
        </div>
    `;
        }

        function clearSearch() {
            const searchInput = document.querySelector('.search-box input');
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            searchInput.value = '';

            if (categoriesBar) {
                categoriesBar.style.opacity = '1';
                categoriesBar.style.pointerEvents = 'auto';
            }

            hideSearchMessage();

            loadVideos();
        }

        function showSearchMessage(text, type) {
            let messageDiv = document.getElementById('searchMessage');

            if (!messageDiv) {
                messageDiv = document.createElement('div');
                messageDiv.id = 'searchMessage';
                messageDiv.className = `search-message ${type}`;

                const mainContent = document.querySelector('.main-content');
                mainContent.insertBefore(messageDiv, mainContent.firstChild);
            }

            messageDiv.innerHTML = `
        <span>${text}</span>
        <button class="close-search-message" onclick="hideSearchMessage()">
            <i class="fas fa-times"></i>
        </button>
    `;

            messageDiv.classList.add('show');
        }

        function hideSearchMessage() {
            const messageDiv = document.getElementById('searchMessage');
            if (messageDiv) {
                messageDiv.classList.remove('show');
                setTimeout(() => {
                    if (messageDiv.parentNode) {
                        messageDiv.parentNode.removeChild(messageDiv);
                    }
                }, 300);
            }
        }

        function addShowAllButton() {
            const existingButton = document.querySelector('.show-all-btn');
            if (existingButton) {
                existingButton.remove();
            }

            const showAllBtn = document.createElement('button');
            showAllBtn.className = 'btn btn-secondary show-all-btn';
            showAllBtn.innerHTML = '<i class="fas fa-eye"></i> إظهار كل الفيديوهات';
            showAllBtn.onclick = clearSearch;

            const videoGrid = document.getElementById('videoGrid');
            videoGrid.parentNode.insertBefore(showAllBtn, videoGrid.nextSibling);
        }

        function getCategoryName(categoryId) {
            const category = categories.find(cat => cat.id === categoryId);
            return category ? category.name : '';
        }

        function setupSearchAutoComplete() {
            const searchInput = document.querySelector('.search-box input');
            let timeoutId;

            searchInput.addEventListener('input', function(e) {
                clearTimeout(timeoutId);

                const searchTerm = e.target.value.trim();

                if (searchTerm.length < 2) {
                    hideSearchSuggestions();
                    return;
                }

                timeoutId = setTimeout(() => {
                    showSearchSuggestions(searchTerm);
                }, 500);
            });

            searchInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    searchVideos();
                }
            });

            searchInput.addEventListener('blur', function() {
                setTimeout(hideSearchSuggestions, 200);
            });
        }

        function showSearchSuggestions(searchTerm) {
            const suggestions = getSearchSuggestions(searchTerm);

            if (suggestions.length === 0) {
                hideSearchSuggestions();
                return;
            }

            let suggestionsDiv = document.getElementById('searchSuggestions');

            if (!suggestionsDiv) {
                suggestionsDiv = document.createElement('div');
                suggestionsDiv.id = 'searchSuggestions';
                suggestionsDiv.className = 'search-suggestions-dropdown';

                const searchContainer = document.querySelector('.search-container');
                searchContainer.appendChild(suggestionsDiv);
            }

            suggestionsDiv.innerHTML = suggestions.map(suggestion => `
        <div class="suggestion-item" onclick="selectSuggestion('${suggestion}')">
            <i class="fas fa-search"></i>
            <span>${suggestion}</span>
        </div>
    `).join('');

            suggestionsDiv.classList.add('show');
        }

        function hideSearchSuggestions() {
            const suggestionsDiv = document.getElementById('searchSuggestions');
            if (suggestionsDiv) {
                suggestionsDiv.classList.remove('show');
            }
        }

        function getSearchSuggestions(searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const suggestions = new Set();

            videos.forEach(video => {
                if (video.title && video.title.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.title);
                }
            });

            videos.forEach(video => {
                if (video.userName && video.userName.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.userName);
                }
            });

            categories.forEach(category => {
                if (category.name.toLowerCase().includes(searchLower)) {
                    suggestions.add(category.name);
                }
            });

            return Array.from(suggestions).slice(0, 5); // الحد الأقصى 5 اقتراحات
        }

        function selectSuggestion(suggestion) {
            const searchInput = document.querySelector('.search-box input');
            searchInput.value = suggestion;
            hideSearchSuggestions();
            searchVideos();
        }

        function searchInCurrentCategory(searchTerm) {
            const activeCategory = document.querySelector('.category-btn.active');
            let categoryId = 'all';

            if (activeCategory && activeCategory.getAttribute('data-category-id')) {
                categoryId = activeCategory.getAttribute('data-category-id');
            }

            let filteredVideos = filterVideosBySearch(searchTerm);

            if (categoryId !== 'all') {
                filteredVideos = filteredVideos.filter(video => video.category === categoryId);
            }

            return filteredVideos;
        }

        function initializeSearch() {
            setupSearchAutoComplete();

            const searchBtn = document.querySelector('.search-btn');
            searchBtn.addEventListener('click', searchVideos);
        }

        document.addEventListener('DOMContentLoaded', function() {
            initializeSearch();
        });

        function isAdmin() {
            return currentUser && currentUser.uid === 'YOUR_ADMIN_UID'; // استبدل بمعرف المدير الفعلي
        }

     
       

        function getElementSafe(selector, context = document) {
            const element = context.querySelector(selector);
            if (!element) {
                console.warn(`⚠️ العنصر غير موجود: ${selector}`);
                return null;
            }
            return element;
        }

        function safeVideoLoading() {
            const videoGrid = getElementSafe('#videoGrid');
            if (!videoGrid) return;

            const loadingElement = document.createElement('div');
            loadingElement.textContent = 'جاري التحميل...';

            safeAppendChild(videoGrid, loadingElement);
        }
        async function checkUserRoles() {
            if (!currentUser) return [];

            try {
                const snapshot = await database.ref('userRoles/' + currentUser.uid).once('value');
                return snapshot.val() || [];
            } catch (error) {
                console.error('❌ خطأ في تحميل الأدوار:', error);
                return [];
            }
        }

        function isAdmin(userRoles = []) {
            return userRoles.includes('admin') || currentUser?.uid === '8kAqTJCIQ6aloY0NmumLk12vxNg1';
        }

        function canDeleteVideo(video, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === video.userId || isAdmin(userRoles);
        }

        function canDeleteComment(comment, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === comment.userId || isAdmin(userRoles);
        }
async function toggleLike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول للإعجاب', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const userLikedRef = database.ref('users/' + currentUser.uid + '/likedVideos');

    const isLiked = userLikedVideos.includes(videoId);
    const likeBtn = document.getElementById('likeBtn');
    const likeCountEl = document.getElementById('likeCount');

    if (isLiked) {
        // إلغاء الإعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = Math.max(0, (v.likes || 0) - 1);
            return v;
        });
        await userLikedRef.transaction(list => {
            if (Array.isArray(list)) {
                const i = list.indexOf(videoId);
                if (i > -1) list.splice(i, 1);
            }
            return list || [];
        });
        const i = userLikedVideos.indexOf(videoId);
        if (i > -1) userLikedVideos.splice(i, 1);
        likeBtn.classList.remove('active');
        likeBtn.querySelector('i').className = 'far fa-thumbs-up';
    } else {
        // إعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = (v.likes || 0) + 1;
            return v;
        });
        await userLikedRef.transaction(list => {
            if (!Array.isArray(list)) list = [];
            if (!list.includes(videoId)) list.push(videoId);
            return list;
        });
        if (!userLikedVideos.includes(videoId)) userLikedVideos.push(videoId);
        likeBtn.classList.add('active');
        likeBtn.querySelector('i').className = 'fas fa-thumbs-up';

        // إشعار لصاحب الفيديو
        if (currentPlayingVideo.userId && currentPlayingVideo.userId !== currentUser.uid) {
            sendNotification(currentPlayingVideo.userId, 'like',
                `${currentUser.displayName} أعجب بفيديو "${currentPlayingVideo.title}"`,
                videoId);
        }
    }

    // تحديث العداد محلياً
    const fresh = videos.find(v => v.id === videoId);
    if (fresh) {
        const currentLikes = (fresh.likes || 0);
        likeCountEl.textContent = currentLikes;
        // بما أن transaction عدّلها، نحدّث مرة أخرى من قاعدة البيانات
        const snap = await videoRef.once('value');
        const newLikes = snap.val()?.likes || 0;
        likeCountEl.textContent = newLikes;
        fresh.likes = newLikes;
        if (currentPlayingVideo.id === videoId) currentPlayingVideo.likes = newLikes;
    }
}

async function toggleDislike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const dislikeBtn = document.getElementById('dislikeBtn');
    const dislikeCountEl = document.getElementById('dislikeCount');

    const snap = await videoRef.once('value');
    const video = snap.val() || {};
    const dislikesBy = video.dislikesBy || {};
    const alreadyDisliked = !!dislikesBy[currentUser.uid];

    await videoRef.transaction(v => {
        if (!v) return v;
        v.dislikesBy = v.dislikesBy || {};
        if (alreadyDisliked) {
            delete v.dislikesBy[currentUser.uid];
            v.dislikes = Math.max(0, (v.dislikes || 0) - 1);
        } else {
            v.dislikesBy[currentUser.uid] = true;
            v.dislikes = (v.dislikes || 0) + 1;
        }
        return v;
    });

    const newSnap = await videoRef.once('value');
    const newDislikes = newSnap.val()?.dislikes || 0;
    dislikeCountEl.textContent = newDislikes;
    dislikeBtn.classList.toggle('active', !alreadyDisliked);
    dislikeBtn.querySelector('i').className = alreadyDisliked ? 'far fa-thumbs-down' : 'fas fa-thumbs-down';
}

// 2. للهاتف والتابلت (تشغيل البطاقة الظاهرة في منتصف الشاشة أثناء التمرير)
let mobileScrollTimer = null;
function handleMobileScrollPreview() {
    if (!window.matchMedia('(hover: none)').matches) return;

    clearTimeout(mobileScrollTimer);
    mobileScrollTimer = setTimeout(() => {
        const cards = document.querySelectorAll('.video-card, .suggested-video');
        if (!cards.length) return;

        const screenCenter = window.innerHeight / 2;
        let closestCard = null;
        let minDistance = Infinity;

        cards.forEach(card => {
            const rect = card.getBoundingClientRect();
            // التأكد أن البطاقة مرئية داخل الشاشة
            if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
                const cardCenter = rect.top + rect.height / 2;
                const distance = Math.abs(screenCenter - cardCenter);
                if (distance < minDistance) {
                    minDistance = distance;
                    closestCard = card;
                }
            }
        });

        if (closestCard) {
            startCardPreview(closestCard, 150);
        }
    }, 250); // ينتظر توقف التمرير لربع ثانية ثم يشغّل الفيديو الأوسط
}

window.addEventListener('scroll', handleMobileScrollPreview, { passive: true });
window.addEventListener('load', handleMobileScrollPreview);

// ========== دوال الترند ==========
 function showTrending() {
    closeSidebar();
    showPage('trending-page');
    loadTrendingVideos('views');
}

function showSubscriptions() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض الاشتراكات', 'error');
        return;
    }

    closeSidebar();
    showPage('subscriptions-page');
    loadSubscriptionsContent();
}



function loadTrendingVideos(filterType = 'views') {
    const trendingVideoGrid = document.getElementById('trendingVideoGrid');
    if (!trendingVideoGrid) return;
    
    trendingVideoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';
    
    // تحديث أزرار التصفية
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-filter') === filterType) {
            btn.classList.add('active');
        }
    });
    
    // نسخ مصفوفة الفيديوهات
    let trendingVideos = [...videos];
    
    // ترتيب حسب التصفية
    switch(filterType) {
        case 'views':
            trendingVideos.sort((a, b) => (b.views || 0) - (a.views || 0));
            break;
        case 'likes':
            trendingVideos.sort((a, b) => (b.likes || 0) - (a.likes || 0));
            break;
        case 'comments':
            trendingVideos.sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0));
            break;
    }
    
    // عرض النتائج
    setTimeout(() => {
        trendingVideoGrid.innerHTML = '';
        
        if (trendingVideos.length === 0) {
            trendingVideoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-fire" style="color: #ccc; font-size: 48px; margin-bottom: 20px;"></i>
                    <h3>لا توجد فيديوهات شائعة</h3>
                    <p>لا توجد فيديوهات متاحة للعرض حالياً</p>
                </div>
            `;
            return;
        }
        
        trendingVideos.slice(0, 20).forEach((video, index) => {
            const videoCard = createTrendingVideoCard(video, filterType, index + 1);
            trendingVideoGrid.appendChild(videoCard);
        });
    }, 800);
}

function createTrendingVideoCard(video, filterType, rank) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card trending-card';
    videoCard.setAttribute('data-video-id', video.id);
    
    let filterValue, filterIcon;
    switch(filterType) {
        case 'views':
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
            break;
        case 'likes':
            filterValue = formatViews(video.likes || 0);
            filterIcon = 'thumbs-up';
            break;
        case 'comments':
            filterValue = formatViews(video.commentsCount || 0);
            filterIcon = 'comments';
            break;
        default:
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
    }

    // تحديد صورة صاحب القناة لكل مستخدم على حدة
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' ? currentUser : null);
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    const defaultThumb = 'https://placehold.co';
    
    videoCard.innerHTML = `
        <div class="trending-badge">#${rank}</div>
        <div class="video-thumbnail">
            <img src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}"
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
                <div class="suggested-duration">${video.duration || '--:--'}</div>

        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span><i class="fas fa-${filterIcon}"></i> ${filterValue}</span>
                    <span>•</span>
                    <span>${formatViews(video.views || 0)} 👁</span>
                </div>
            </div>
        </div>
    `;
    
    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });
    
    return videoCard;
}

function formatViews(num) {
    const views = parseInt(num) || 0;
    if (views >= 1000000) {
        return (views / 1000000).toFixed(1).replace('.0', '') + 'M'; // أو 'م' للعربية
    } else if (views >= 1000) {
        return (views / 1000).toFixed(1).replace('.0', '') + 'K'; // أو 'ك' للعربية
    }
    return views.toString();
}

function formatDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return ''; // حماية إضافية في حال كان التاريخ تالفاً

    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    
    if (diffDay > 7) {
        return date.toLocaleDateString('en-US');
    } else if (diffDay > 0) {
        return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    } else if (diffHour > 0) {
        return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`;
    } else if (diffMin > 0) {
        return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`;
    } else {
        return 'Just now';
    }
}  



function filterTrending(filterType) {
    loadTrendingVideos(filterType);
}

function filterTrendingByTime(timeRange) {
    const timeText = getTimeRangeText(timeRange);
    showGlobalMessage(`تم تطبيق التصفية للفترة: ${timeText}`, 'info');
    loadTrendingVideos('views');
}

function getTimeRangeText(timeRange) {
    const ranges = {
        'alltime': 'كل الوقت',
        'today': 'اليوم',
        'week': 'هذا الأسبوع',
        'month': 'هذا الشهر'
    };
    
    return ranges[timeRange] || timeRange;
}


async function loadSubscriptionsContent() {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser || !activeUser.uid) return;

    const channelsContainer = document.getElementById('subscriptionsChannels');
    const countEl = document.getElementById('subscriptionsCount');
    const videosCountEl = document.getElementById('subscriptionsVideos');

    if (!channelsContainer) return;

    // التحقق من روابط الصور
    const validAvatar = (...values) => {
        for (const value of values) {
            if (
                typeof value === 'string' &&
                value.trim() !== '' &&
                value.trim() !== 'null' &&
                value.trim() !== 'undefined'
            ) {
                return value.trim();
            }
        }
        return '';
    };

    // عرض صورة القناة
    const setAvatar = (element, imageUrl, fallback) => {
        if (!element) return;

        element.replaceChildren();
        element.style.backgroundImage = 'none';

        if (!imageUrl) {
            element.textContent = fallback;
            return;
        }

        const img = document.createElement('img');

        img.src = imageUrl;
        img.alt = 'صورة القناة';

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: '50%',
            display: 'block'
        });

        img.onerror = () => {
            img.remove();
            element.textContent = fallback;
        };

        element.appendChild(img);
    };

    // حالة التحميل
    channelsContainer.innerHTML = `
        <div class="loading" style="text-align:center;padding:40px;">
            <div class="spinner"></div>
            <p style="margin-top:12px;color:var(--text-secondary,#aaa);">
                جاري تحميل القنوات...
            </p>
        </div>
    `;

    try {

        // 1. جلب الاشتراكات الخاصة بالمستخدم الحالي
        const snapshot = await database
            .ref(`users/${activeUser.uid}/subscriptions`)
            .once('value');

        const rawSubs = snapshot.val();
        let channelList = [];

        // دعم المصفوفة والكائن
        if (Array.isArray(rawSubs)) {

            channelList = rawSubs
                .filter(item => item !== null && item !== undefined)
                .map(item => {

                    if (typeof item === 'object') {
                        return {
                            ...item,
                            id: item.id || item.channelId
                        };
                    }

                    return { id: String(item) };
                });

        } else if (rawSubs && typeof rawSubs === 'object') {

            channelList = Object.entries(rawSubs)
                .filter(([key, value]) =>
                    value !== false &&
                    value !== null &&
                    value !== undefined
                )
                .map(([key, value]) => {

                    if (typeof value === 'object') {
                        return {
                            ...value,
                            id: value.id || value.channelId || key
                        };
                    }

                    return { id: key };
                });
        }

        // إزالة المعرفات الفارغة والمكررة
        const uniqueChannels = new Map();

        channelList.forEach(sub => {
            if (sub.id === null || sub.id === undefined) return;

            const id = String(sub.id).trim();

            if (id) {
                uniqueChannels.set(id, {
                    ...sub,
                    id
                });
            }
        });

        channelList = [...uniqueChannels.values()];

        if (countEl) {
            countEl.textContent = channelList.length;
        }

        // لا توجد اشتراكات
        if (channelList.length === 0) {

            if (videosCountEl) {
                videosCountEl.textContent = '0';
            }

            channelsContainer.innerHTML = `
                <div class="empty-state"
                     style="text-align:center;padding:50px 20px;">

                    <i class="fas fa-users"
                       style="font-size:48px;margin-bottom:16px;opacity:.3;color:#ff6b6b;">
                    </i>

                    <h3 style="margin-bottom:8px;">
                        لا توجد اشتراكات حالياً
                    </h3>

                    <p style="color:var(--text-secondary,#aaa);margin-bottom:20px;">
                        اشترك في القنوات لتظهر هنا وتتابع أحدث فيديوهاتها
                    </p>

                    <button class="filter-btn active"
                            onclick="showPage('home-page')">
                        <i class="fas fa-video"></i>
                        استكشاف الفيديوهات
                    </button>
                </div>
            `;

            return;
        }

        // 2. الحصول على قائمة الفيديوهات
        const videoList =
            typeof videos !== 'undefined' && Array.isArray(videos)
                ? videos
                : [];

        const channelIds = channelList.map(c => String(c.id));

        const totalSubVideos = videoList.filter(video =>
            channelIds.includes(String(video.userId))
        ).length;

        if (videosCountEl) {
            videosCountEl.textContent = totalSubVideos;
        }

        // 3. جلب الملفات العامة لجميع القنوات
        console.log('🚀 جاري تحميل ملفات القنوات العامة...');

        const profileResults = await Promise.all(
            channelList.map(async sub => {

                const channelId = String(sub.id);

                try {
                    const profileSnapshot = await database
                        .ref(`publicProfiles/${channelId}`)
                        .once('value');

                    return {
                        id: channelId,
                        profile: profileSnapshot.val() || {}
                    };

                } catch (error) {

                    console.warn(
                        'تعذر تحميل الملف العام للقناة:',
                        channelId,
                        error
                    );

                    return {
                        id: channelId,
                        profile: {}
                    };
                }
            })
        );

        const publicProfiles = new Map(
            profileResults.map(item => [
                item.id,
                item.profile
            ])
        );

        console.log(
            '✅ تم تحميل الملفات العامة:',
            profileResults.length
        );

        // 4. تنظيف القائمة القديمة
        channelsContainer.innerHTML = '';

        // صورة الحساب الحالي من الهيدر
        const headerImg = document.getElementById('headerAvatarImage');

        const headerAvatar =
            headerImg &&
            headerImg.src &&
            headerImg.src !== window.location.href &&
            headerImg.style.display !== 'none'
                ? headerImg.src
                : '';

        // 5. إنشاء بطاقات القنوات
        channelList.forEach(sub => {

            const channelId = String(sub.id);

            const isMyChannel =
                channelId === String(activeUser.uid);

            // بيانات الملف العام
            const publicProfile =
                publicProfiles.get(channelId) || {};

            // جميع فيديوهات هذه القناة
            const channelVideos = videoList.filter(video =>
                String(video.userId) === channelId
            );

            // البحث عن بيانات اسم القناة
            const sampleVideo =
                channelVideos.find(video => video.userName) ||
                channelVideos[0] ||
                null;

            // البحث عن فيديو يحتوي على صورة القناة
            const videoWithAvatar = channelVideos.find(video =>
                validAvatar(
                    video.userAvatar,
                    video.channelAvatar,
                    video.avatar,
                    video.photoURL,
                    video.photoUrl,
                    video.profileImage
                )
            );

            const channelVideosCount = channelVideos.length;

            // اسم القناة
            const channelName = validAvatar(
                publicProfile.displayName,
                publicProfile.name,
                sub.name,
                sub.channelName,
                sampleVideo?.userName,
                isMyChannel
                    ? activeUser.displayName
                    : ''
            ) || 'قناة مشترك بها';

            // صورة الحساب الحالي
            const ownAvatar = isMyChannel
                ? validAvatar(
                    activeUser.photoURL,
                    activeUser.photoUrl,
                    activeUser.avatar,
                    activeUser.userAvatar,
                    activeUser.profileImage,
                    headerAvatar
                )
                : '';

            // صورة القناة من المصادر المختلفة
            const avatarUrl = validAvatar(

                // المصدر الأساسي: الملف العام في Firebase
                publicProfile.avatar,
                publicProfile.photoURL,
                publicProfile.photoUrl,
                publicProfile.userAvatar,
                publicProfile.channelAvatar,

                // بيانات الاشتراك
                sub.avatar,
                sub.photoURL,
                sub.photoUrl,
                sub.userAvatar,
                sub.channelAvatar,
                sub.profileImage,
                sub.avatarUrl,

                // بيانات فيديوهات القناة
                videoWithAvatar?.userAvatar,
                videoWithAvatar?.channelAvatar,
                videoWithAvatar?.avatar,
                videoWithAvatar?.photoURL,
                videoWithAvatar?.photoUrl,
                videoWithAvatar?.profileImage,

                // صورة حسابك إذا كانت القناة قناتك
                ownAvatar
            );

            const fallbackLetter =
                channelName.charAt(0).toUpperCase() || 'ا';

            // إنشاء البطاقة
            const channelElement = document.createElement('div');

            channelElement.className = 'channel-item';

            channelElement.onclick = () => {
                showGlobalMessage(
                    `عرض قناة: ${channelName}`,
                    'info'
                );
            };

            // عنصر صورة القناة
            const avatarElement = document.createElement('div');

            avatarElement.className = 'channel-avatar-circle';
            avatarElement.dataset.userId = channelId;

            setAvatar(
                avatarElement,
                avatarUrl,
                fallbackLetter
            );

            // معلومات القناة
            const infoElement = document.createElement('div');

            infoElement.className = 'channel-info-text';

            const nameElement = document.createElement('h4');
            nameElement.textContent = channelName;

            const countElement = document.createElement('p');
            countElement.textContent =
                `${channelVideosCount} فيديو`;

            infoElement.appendChild(nameElement);
            infoElement.appendChild(countElement);

            // زر إلغاء الاشتراك
            const unsubscribeBtn = document.createElement('button');

            unsubscribeBtn.className = 'unsubscribe-btn';

            unsubscribeBtn.innerHTML = `
                <i class="fas fa-user-minus"></i>
                إلغاء الاشتراك
            `;

            unsubscribeBtn.onclick = event => {
                event.stopPropagation();
                toggleSubscribe(channelId);
            };

            // تجميع البطاقة
            channelElement.appendChild(avatarElement);
            channelElement.appendChild(infoElement);
            channelElement.appendChild(unsubscribeBtn);

            channelsContainer.appendChild(channelElement);

            // مزامنة صور القناة الأخرى الموجودة في الصفحة
            if (avatarUrl) {

                document.querySelectorAll(
                    '.channel-avatar-circle[data-user-id]'
                ).forEach(element => {

                    if (
                        String(element.dataset.userId) === channelId &&
                        element !== avatarElement
                    ) {
                        setAvatar(
                            element,
                            avatarUrl,
                            fallbackLetter
                        );
                    }
                });
            }

            // سجل تشخيصي لكل قناة
            console.log(
                `📺 ${channelName}`,
                {
                    channelId,
                    avatar: avatarUrl || 'لا توجد صورة',
                    source: publicProfile.avatar
                        ? 'publicProfiles'
                        : avatarUrl
                            ? 'مصدر احتياطي'
                            : 'بدون صورة',
                    videos: channelVideosCount
                }
            );
        });

        console.log('✅ اكتمل تحميل الاشتراكات وصور القنوات');

    } catch (error) {

        console.error(
            '❌ خطأ في تحميل الاشتراكات:',
            error
        );

        channelsContainer.innerHTML = `
            <div class="empty-state"
                 style="text-align:center;padding:40px;">

                <i class="fas fa-exclamation-triangle"
                   style="font-size:42px;margin-bottom:12px;color:#ff6b6b;">
                </i>

                <h3>تعذر تحميل الاشتراكات</h3>

                <p style="color:var(--text-secondary,#aaa);">
                    تحقق من الاتصال وقواعد صلاحيات Firebase
                </p>
            </div>
        `;
    }
}


function toggleSubscribe(channelId) {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    if (!confirm('هل تريد إلغاء الاشتراك من هذه القناة؟')) return;

    const subsRef = database.ref(`users/${activeUser.uid}/subscriptions`);
    subsRef.once('value').then(snapshot => {
        const rawSubs = snapshot.val();

        if (Array.isArray(rawSubs)) {
            const updatedList = rawSubs.filter(item => {
                const id = typeof item === 'object' ? item.id : String(item);
                return id !== String(channelId);
            });
            return subsRef.set(updatedList);
        } else {
            return subsRef.child(channelId).remove();
        }
    }).then(() => {
        showGlobalMessage('تم إلغاء الاشتراك بنجاح', 'success');
        if (typeof userSubscriptions !== 'undefined' && Array.isArray(userSubscriptions)) {
            const idx = userSubscriptions.indexOf(channelId);
            if (idx > -1) userSubscriptions.splice(idx, 1);
        }
        loadSubscriptionsContent();
    }).catch(error => {
        console.error('خطأ في إلغاء الاشتراك:', error);
        showGlobalMessage('حدث خطأ أثناء إلغاء الاشتراك', 'error');
    });
}

 function showLibrary() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض المكتبة', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    
    // 1. إظهار صفحة المكتبة أولاً
    showPage('Maktaba-page');
    
    // 2. تحديث أرقام الإحصائيات
    loadLibraryStats();

    // 3. استدعاء دالتك لرسم المخطط البياني بعد ظهور الصفحة
    setTimeout(() => {
        if (typeof createViewsChart === 'function') {
            createViewsChart();
        }
    }, 100);
}


function loadLibraryStats() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    // 1. تصفية فيديوهات المستخدم الحالي فقط
    const myVideos = (typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];

    // 2. حساب المجاميع
    const totalVideos = myVideos.length;
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);
    const totalLikes = myVideos.reduce((sum, v) => sum + (Number(v.likes) || 0), 0);
    const totalComments = myVideos.reduce((sum, v) => sum + (Number(v.commentsCount) || 0), 0);

    // حساب متوسط المشاهدات والوقت التقديري (بافتراض متوسط 3 دقائق لكل 👁)
    const avgPerVideo = totalVideos > 0 ? Math.round(totalViews / totalVideos) : 0;
    const watchMinutes = totalViews * 3;
    // حساب الأرباح التقديرية (مثلاً 1.50$ لكل 1000 👁)
    const earnings = ((totalViews / 1000) * 1.5).toFixed(2);

    // 3. تحديث الأرقام في الواجهة
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setVal('totalViews', totalViews.toLocaleString());
    setVal('totalLikes', totalLikes.toLocaleString());
    setVal('totalComments', totalComments.toLocaleString());
    setVal('totalVideos', totalVideos.toLocaleString());
    setVal('watchMinutes', watchMinutes.toLocaleString());
    setVal('avgPerVideo', avgPerVideo.toLocaleString());
    setVal('currentEarnings', `$${earnings}`);

    // 4. رسم المخطط البياني لآخر 7 أيام (إذا كانت مكتبة Chart.js محملة في الصفحة)
    renderLibraryChart(totalViews);
}

let libraryChartInstance = null;
function renderLibraryChart(totalViews) {
    const canvas = document.getElementById('viewsChart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (libraryChartInstance) {
        libraryChartInstance.destroy();
    }

    const days = ['قبل 6 أيام', 'قبل 5 أيام', 'قبل 4 أيام', 'قبل 3 أيام', 'قبل يومين', 'أمس', 'اليوم'];
    const base = Math.max(1, Math.floor(totalViews / 7));
    const dataPoints = [
        Math.round(base * 0.6),
        Math.round(base * 0.8),
        Math.round(base * 0.7),
        Math.round(base * 1.1),
        Math.round(base * 0.9),
        Math.round(base * 1.3),
        Math.max(0, totalViews - Math.round(base * 5.4))
    ];

    libraryChartInstance = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels: days,
            datasets: [{
                label: 'المشاهدات',
                data: dataPoints,
                borderColor: '#ff6b6b',
                backgroundColor: 'rgba(255, 107, 107, 0.15)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#ff6b6b'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' } },
                x: { grid: { display: false } }
            }
        }
    });
}


let viewsChartInstance = null;

function createViewsChart() {
    const ctx = document.getElementById('viewsChart');
    if (!ctx) return;

    const canvas = ctx.getContext('2d');
    if (!canvas) return;

    // 1. تدمير الرسم البياني السابق إذا كان موجوداً لتجنب التداخل
    if (viewsChartInstance) {
        viewsChartInstance.destroy();
        viewsChartInstance = null;
    }

    // 2. جلب مشاهدات فيديوهات المستخدم الحالي
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    const myVideos = (activeUser && typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);

    // 3. تجهيز أيام الأسبوع وبيانات المشاهدات
    const labels = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
    const avgDaily = Math.floor(totalViews / 7);
    const data = totalViews > 0
        ? [
            Math.round(avgDaily * 0.5),
            Math.round(avgDaily * 0.8),
            Math.round(avgDaily * 0.7),
            Math.round(avgDaily * 1.2),
            Math.round(avgDaily * 0.9),
            Math.round(avgDaily * 1.4),
            totalViews
          ]
        : [0, 0, 0, 0, 0, 0, 0];

    // 4. إنشاء الرسم البياني عبر مكتبة Chart.js
    try {
        viewsChartInstance = new Chart(canvas, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'المشاهدات',
                    data: data,
                    borderColor: '#ff6b6b',
                    backgroundColor: 'rgba(255, 107, 107, 0.15)',
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#ff6b6b',
                    pointBorderColor: '#fff',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        rtl: true,
                        callbacks: {
                            label: function(context) {
                                const val = context.parsed.y || 0;
                                return `المشاهدات: ${typeof formatViews === 'function' ? formatViews(val) : val}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#aaa'
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.06)'
                        },
                        ticks: {
                            color: '#aaa',
                            callback: function(value) {
                                return typeof formatViews === 'function' ? formatViews(value) : value;
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('❌ خطأ في إنشاء الرسم البياني:', error);
    }
}
// 1. فتح صفحة السجل
// ========== دوال صفحة السجل ==========
function showHistory() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض سجل ال👁', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('history-page');
    loadHistoryContent();
}

function loadHistoryContent() {
    if (!currentUser) return;

    const historyGrid = document.getElementById('historyVideoGrid');
    if (!historyGrid) return;

    historyGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل سجل المشاهدة...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/history`).orderByChild('watchedAt').once('value')
        .then(snapshot => {
            historyGrid.innerHTML = '';
            const historyData = snapshot.val();

            if (!historyData) {
                historyGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-history"></i>
                        <h3>سجل المشاهدة فارغ</h3>
                        <p>الفيديوهات التي تشاهدها ستظهر هنا تلقائياً</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const historyItems = Object.entries(historyData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { watchedAt: info }) }))
                .sort((a, b) => (b.watchedAt || 0) - (a.watchedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            historyItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                             <div class="suggested-duration">${video.duration || '--:--'}</div>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span><i class="fas fa-clock"></i> تمت المشاهدة ${typeof formatDate === 'function' ? formatDate(item.watchedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                historyGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل السجل:', error);
            historyGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل السجل</p></div>`;
        });
}


function clearWatchHistory() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح سجل ال👁 بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/history`).remove()
        .then(() => {
            showGlobalMessage('تم مسح سجل ال👁 بنجاح', 'success');
            loadHistoryContent();
        })
        .catch(error => {
            console.error('خطأ في مسح السجل:', error);
            showGlobalMessage('تعذر مسح السجل', 'error');
        });
}

// ========== دوال صفحة ال👁 لاحقاً ==========
function showWatchLater() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض قائمة ال👁 لاحقاً', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('watch-later-page');
    loadWatchLaterContent();
}

function loadWatchLaterContent() {
    if (!currentUser) return;

    const watchLaterGrid = document.getElementById('watchLaterVideoGrid');
    if (!watchLaterGrid) return;

    watchLaterGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل قائمة المشاهدة لاحقاً...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/watchLater`).orderByChild('addedAt').once('value')
        .then(snapshot => {
            watchLaterGrid.innerHTML = '';
            const savedData = snapshot.val();

            if (!savedData) {
                watchLaterGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-clock"></i>
                        <h3>لا توجد فيديوهات محفوظة</h3>
                        <p>احفظ الفيديوهات التي تريد مشاهدتها لاحقاً لتجدها هنا</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const savedItems = Object.entries(savedData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { addedAt: info }) }))
                .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            savedItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                        <button class="remove-watch-later-btn" onclick="event.stopPropagation(); toggleWatchLater('${video.id}')" title="إزالة من القائمة">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span>${formatViews(video.views || 0)} 👁</span>
                                <span>•</span>
                                <span>أُضيف ${typeof formatDate === 'function' ? formatDate(item.addedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                watchLaterGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل المشاهدة لاحقاً:', error);
            watchLaterGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل القائمة</p></div>`;
        });
}

function toggleWatchLater(videoId) {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لحفظ الفيديوهات', 'error');
        return;
    }

    const itemRef = database.ref(`users/${currentUser.uid}/watchLater/${videoId}`);
    itemRef.once('value').then(snapshot => {
        if (snapshot.exists()) {
            return itemRef.remove().then(() => {
                showGlobalMessage('تمت الإزالة من ال👁 لاحقاً', 'info');
                const wlPage = document.getElementById('watch-later-page');
                if (wlPage && wlPage.classList.contains('active')) {
                    loadWatchLaterContent();
                }
            });
        } else {
            return itemRef.set({ addedAt: Date.now() }).then(() => {
                showGlobalMessage('تم الحفظ في ال👁 لاحقاً', 'success');
            });
        }
    }).catch(error => {
        console.error('خطأ في تحديث ال👁 لاحقاً:', error);
    });
}

function clearWatchLater() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح قائمة ال👁 لاحقاً بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/watchLater`).remove()
        .then(() => {
            showGlobalMessage('تم مسح القائمة بنجاح', 'success');
            loadWatchLaterContent();
        })
        .catch(error => {
            console.error('خطأ في مسح القائمة:', error);
            showGlobalMessage('تعذر مسح القائمة', 'error');
        });
}


// البحث عن أول رابط صورة صالح
function getValidAvatarUrl(...values) {
    for (const value of values) {
        if (
            typeof value === 'string' &&
            value.trim() &&
            value.trim() !== 'null' &&
            value.trim() !== 'undefined'
        ) {
            return value.trim();
        }
    }

    return '';
}

// إنشاء صورة القناة أو تحديثها
function renderChannelAvatar(element, imageUrl, fallbackLetter = 'ا') {
    if (!element) return;

    element.replaceChildren();
    element.style.backgroundImage = 'none';

    if (!imageUrl) {
        element.textContent = fallbackLetter;
        return;
    }

    const img = document.createElement('img');

    img.src = imageUrl;
    img.alt = 'صورة القناة';

    Object.assign(img.style, {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: '50%',
        display: 'block'
    });

    img.onerror = () => {
        img.remove();
        element.textContent = fallbackLetter;
    };

    element.appendChild(img);
}

// تحديث جميع صور قناة معينة في الصفحة
function syncChannelAvatar(userId, imageUrl, fallbackLetter = 'ا') {
    if (!userId || !imageUrl) return;

    document.querySelectorAll('.channel-avatar-circle[data-user-id]')
        .forEach(element => {
            if (String(element.dataset.userId) === String(userId)) {
                renderChannelAvatar(element, imageUrl, fallbackLetter);
            }
        });
}

// استخراج صورة القناة من جميع المصادر المتاحة
function getChannelAvatarUrl(sub, channelId, activeUser) {
    const channelVideos = Array.isArray(videos)
        ? videos.filter(v => String(v.userId) === String(channelId))
        : [];

    // ابحث عن فيديو يحتوي فعلياً على صورة، وليس أول فيديو فقط
    const videoWithAvatar = channelVideos.find(v =>
        getValidAvatarUrl(
            v.userAvatar,
            v.channelAvatar,
            v.avatar,
            v.photoURL,
            v.photoUrl,
            v.profileImage
        )
    );

    const isMyChannel =
        activeUser && String(channelId) === String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    const myHeaderAvatar = headerImg &&
        headerImg.src &&
        headerImg.src !== window.location.href &&
        headerImg.style.display !== 'none'
            ? headerImg.src
            : '';

    return getValidAvatarUrl(
        // بيانات الاشتراك
        sub.avatar,
        sub.photoURL,
        sub.photoUrl,
        sub.userAvatar,
        sub.channelAvatar,
        sub.profileImage,
        sub.avatarUrl,

        // بيانات فيديوهات القناة
        videoWithAvatar?.userAvatar,
        videoWithAvatar?.channelAvatar,
        videoWithAvatar?.avatar,
        videoWithAvatar?.photoURL,
        videoWithAvatar?.photoUrl,
        videoWithAvatar?.profileImage,

        // بيانات المستخدم الحالي فقط
        isMyChannel ? myHeaderAvatar : '',
        isMyChannel ? activeUser.photoURL : '',
        isMyChannel ? activeUser.photoUrl : '',
        isMyChannel ? activeUser.avatar : ''
    );
}
//**************//
 

  const CLOUDINARY_CLOUD_NAME = "nnag6nrm";
const CLOUDINARY_IMAGE_PRESET = "lebbook_video";
const CLOUDINARY_VIDEO_PRESET = "vedio-Upload";
const CLOUDINARY_IMAGE_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const CLOUDINARY_VIDEO_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
        let videos = [];
        let currentUser = null;
        let selectedAvatarFile = null;
        let currentPlayingVideo = null;
        let userSubscriptions = [];
        let userLikedVideos = [];
        let categories = [];
        let unreadNotificationsCount = 0;

        const ADMIN_UID = '8kAqTJCIQ6aloY0NmumLk12vxNg1';

        document.addEventListener('DOMContentLoaded', function() {
            initializeApp();
        });

        function initializeApp() {
            console.log('🚀 بدء تهيئة التطبيق...');

            setupEventListeners();
            setupAuthStateListener();
            setupAvatarUpload();
            loadCategories();

            const closePlayerBtn = document.getElementById('closePlayer');
            if (closePlayerBtn) {
                closePlayerBtn.addEventListener('click', closeVideoPlayer);
            }

            initializeSearch();
            setupRealtimeListeners();

            loadVideos();

            setTimeout(() => {
                if (isAdmin()) {
                 
                    console.log('🎯 أدوات المدير مفعلة');
                }
            }, 1000);

            console.log('✅ تم تهيئة التطبيق بنجاح');
        }

        function toggleVideoSource() {
            const source = document.querySelector('input[name="videoSource"]:checked').value;
            document.getElementById('youtubeSourceSection').style.display = source === 'youtube' ? 'block' : 'none';
            document.getElementById('cloudinarySourceSection').style.display = source === 'cloudinary' ? 'block' : 'none';
        }
 

async function syncUserAvatars(imageUrl, fallbackLetter = 'ا') {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser?.uid) return;

    const uid = String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    // الصورة الأساسية للحساب الحالي
    const finalUrl =
        imageUrl ||
        (headerImg && headerImg.src !== location.href
            ? headerImg.src
            : '');

    if (!finalUrl || !/^https?:\/\//i.test(finalUrl)) return;

    // تحديث الصورة الأساسية
    if (headerImg) {
        headerImg.src = finalUrl;
        headerImg.style.display = 'block';
    }

    // تحديث عناصر المستخدم الحالي فقط
    const selectors = [
        '.channel-avatar[data-user-id]',
        '.channel-avatar-circle[data-user-id]',
        '.channel-avatar-large[data-user-id]',
        '.comment-avatar[data-user-id]'
    ];

    document.querySelectorAll(selectors.join(',')).forEach(element => {
        if (String(element.dataset.userId) !== uid) return;

        applyPublicAvatar(element, finalUrl, fallbackLetter);
    });

    // تحديث الملف العام ليتمكن الآخرون من رؤية الصورة
    try {
        await database.ref(`publicProfiles/${uid}`).update({
            avatar: finalUrl,
            displayName:
                activeUser.displayName ||
                activeUser.userName ||
                'مستخدم'
        });

        console.log('✅ تمت مزامنة الصورة الأساسية والملف العام:', uid);

    } catch (error) {
        console.error('خطأ في حفظ الصورة العامة:', error);
    }
}

async function loadViewedChannelAvatar(channelUserId, channelName = 'ا') {
    const element = document.getElementById('channelAvatar');

    if (!element || !channelUserId) {
        console.warn('لم يتم تحديد صاحب القناة');
        return;
    }

    const uid = String(channelUserId);

    element.dataset.userId = uid;
    element.textContent = channelName.charAt(0) || 'ا';

    try {
        const snapshot = await database
            .ref(`publicProfiles/${uid}`)
            .once('value');

        const profile = snapshot.val();

        if (element.dataset.userId !== uid) return;

        if (!profile?.avatar) {
            console.warn('لا توجد صورة في publicProfiles:', uid);
            return;
        }

        const img = new Image();

        img.onload = () => {
            if (element.dataset.userId !== uid) return;

            element.replaceChildren(img);
            element.style.backgroundImage = 'none';
        };

        img.onerror = () => {
            console.error('تعذر تحميل صورة القناة:', profile.avatar);
        };

        img.src = profile.avatar;
        img.alt = profile.displayName || channelName;

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            borderRadius: '50%',
            display: 'block'
        });

    } catch (error) {
        console.error('خطأ في تحميل صورة القناة:', error);
    }
}

 
 (function () {
  'use strict';

  // ---- 1. حالة الصوت والتفاعل ----
  if (typeof window.isPreviewMuted === 'undefined') {
    window.isPreviewMuted = true;
  }
  let hasEverInteracted = false;

  document.addEventListener(
    'pointerdown',
    () => {
      hasEverInteracted = true;
    },
    { capture: true, once: true }
  );

  // ---- 2. حالة المعاينة وتتبع الثواني ----
  const previewProgressMap = {};
  let previewStartTime = 0;
  let activeVideoKey = null;
  let activeIsIframe = false;

  function getCurrentElapsedSeconds(videoKey) {
    const base = previewProgressMap[videoKey] || 0;
    if (activeVideoKey === videoKey && activeIsIframe && previewStartTime > 0) {
      return base + Math.floor((Date.now() - previewStartTime) / 1000);
    }
    return base;
  }

  function saveCurrentPreviewProgress() {
    if (activeVideoKey && activeIsIframe && previewStartTime > 0) {
      const elapsedSeconds = Math.floor((Date.now() - previewStartTime) / 1000);
      if (elapsedSeconds > 0) {
        previewProgressMap[activeVideoKey] =
          (previewProgressMap[activeVideoKey] || 0) + elapsedSeconds;
      }
    }
    previewStartTime = 0;
    activeVideoKey = null;
    activeIsIframe = false;
  }

  // ---- 3. بناء رابط يوتيوب الكامل والصحيح (مع www) ----
  function buildYouTubeEmbedUrl(ytId, isMuted, startSec = 0) {
    const startParam = startSec > 0 ? '&start=' + Math.floor(startSec) : '';
    const originParam =
      location.origin && location.origin.startsWith('http')
        ? '&origin=' + encodeURIComponent(location.origin)
        : '';
    const baseYt = ['https://www.youtube.com', 'embed', ytId].join('/');
    return (
      baseYt +
      '?autoplay=1&mute=' +
      (isMuted ? '1' : '0') +
      '&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1' +
      originParam +
      startParam
    );
  }

  // ---- 4. مزامنة الصوت لـ YouTube Iframe و Cloudinary Video ----
  function syncFrameAudio(frame, shouldMute) {
    if (!frame) return;

    if (frame.tagName === 'IFRAME') {
      const ytId = frame.dataset.ytId || extractYouTubeId(frame.src);
      if (!ytId) return;

      // حفظ التقدم الحالي قبل تحديث الإطار حتى يكمل من نفس الثانية
      const currentSec = getCurrentElapsedSeconds(ytId);
      if (activeVideoKey === ytId) {
        previewProgressMap[ytId] = currentSec;
        previewStartTime = Date.now();
      }

      // تحديث الرابط مباشرة داخل نقرة المستخدم يضمن عمل الصوت في Chrome دون توقف
      frame.src = buildYouTubeEmbedUrl(ytId, shouldMute, currentSec);
    } else if (frame.tagName === 'VIDEO') {
      if (shouldMute) {
        frame.muted = true;
        frame.setAttribute('muted', '');
        if (frame.paused) frame.play().catch(() => {});
      } else {
        frame.removeAttribute('muted');
        frame.muted = false;
        frame.volume = 1;

        const p = frame.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            frame.muted = true;
            frame.setAttribute('muted', '');
            window.isPreviewMuted = true;
            const icon = frame.parentElement?.querySelector('.preview-mute-btn i');
            if (icon) icon.className = 'fas fa-volume-mute';
            frame.play().catch(() => {});
          });
        }
      }
    }
  }

  // ---- 5. دوال استخراج المعرّفات ----
  function extractYouTubeId(input) {
    if (!input || typeof input !== 'string') return null;
    const s = input.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.hostname === 'youtu.be') {
        const id = u.pathname.slice(1).split('/')[0];
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    } catch (_) {
      const m = s.match(/(?:v=|\/)([A-Za-z0-9_-]{11})(?:[&?/]|$)/);
      if (m) return m[1];
    }
    return null;
  }

  function normalizeCloudinaryUrl(url) {
    if (!url || !url.includes('cloudinary.com')) return url;
    const qIndex = url.indexOf('?');
    const base = qIndex === -1 ? url : url.slice(0, qIndex);
    const query = qIndex === -1 ? '' : url.slice(qIndex);
    let fixed = base.replace(/\.(jpg|jpeg|png|webp|gif)$/i, '.mp4');
    if (!/\/upload\/[^/]*q_auto/.test(fixed)) {
      fixed = fixed.replace('/upload/', '/upload/q_auto:low,w_480/');
    }
    return fixed + query;
  }

  function buildPreviewHtml(ytId, videoUrl, startSec = 0) {
    const isYt = Boolean(ytId);
    // يوتيوب يبدأ دائماً صامتاً عند التمرير بالماوس حتى لا يحظره Chrome
    const startMuted = window.isPreviewMuted || !hasEverInteracted;
    const muteIcon = startMuted ? 'fa-volume-mute' : 'fa-volume-up';

    const muteBtnHtml = `
      <button type="button" class="preview-mute-btn" title="كتم / تشغيل الصوت">
        <i class="fas ${muteIcon}"></i>
      </button>
    `;

    if (ytId) {
      const ytEmbedSrc = buildYouTubeEmbedUrl(ytId, startMuted, startSec);
      return `
        <iframe class="hover-preview-frame" data-yt-id="${ytId}" style="pointer-events:none;" src="${ytEmbedSrc}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
        ${muteBtnHtml}
      `;
    }

    if (videoUrl) {
      return `
        <video class="hover-preview-frame" style="pointer-events:none;" src="${videoUrl}" muted loop playsinline></video>
        ${muteBtnHtml}
      `;
    }

    return '';
  }

  function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach((v) => {
      v.pause();
      v.muted = true;
      v.removeAttribute('src');
      v.load();
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach((el) => el.remove());
  }

  // ---- 6. بدء المعاينة عند المرور بالماوس ----
  function startCardPreview(card, delay = 300) {
    if (!card || card === window.activePreviewCard) return;

    clearTimeout(window.previewDelayTimer);
    if (window.activePreviewCard) {
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }

    window.activePreviewCard = card;
    const thumbBox = card.querySelector('.video-thumbnail, .suggested-thumbnail');
    if (!thumbBox) return;

    window.previewDelayTimer = setTimeout(() => {
      if (window.activePreviewCard !== card) return;

      const img = thumbBox.querySelector('img');
      const imgSrc = img ? img.src : '';
      const cardId = card.getAttribute('data-video-id');

      let ytId = null;
      let videoUrl = '';
      let foundVideo = null;

      if (typeof videos !== 'undefined' && Array.isArray(videos)) {
       foundVideo = cardId
    ? videos.find(v => String(v.id) === String(cardId))
    : videos.find((v) => {
        if (!v.thumbnail) return false;
        if (v.thumbnail === imgSrc) return true;

        try {
            return new URL(v.thumbnail, location.origin).href === imgSrc;
        } catch {
            return false;
        }
    });
}
      if (foundVideo) {
        const url = foundVideo.url || foundVideo.videoUrl || '';
        const isYouTube =
          foundVideo.platform === 'youtube' ||
          url.includes('youtube.com') ||
          url.includes('youtu.be');

        if (isYouTube) {
          ytId = extractYouTubeId(foundVideo.videoId) || extractYouTubeId(url);
        } else {
          videoUrl = normalizeCloudinaryUrl(url);
        }
      } else if (imgSrc.includes('ytimg.com') || imgSrc.includes('youtube.com')) {
        const ytMatch = imgSrc.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (ytMatch) ytId = ytMatch[1];
      }

      const videoKey = ytId || videoUrl;
      if (!videoKey || thumbBox.querySelector('.hover-preview-frame')) return;

      const savedSeconds = previewProgressMap[videoKey] || 0;
      activeVideoKey = videoKey;
      activeIsIframe = Boolean(ytId);
      previewStartTime = Date.now();

      thumbBox.insertAdjacentHTML('beforeend', buildPreviewHtml(ytId, videoUrl, savedSeconds));
      const frame = thumbBox.querySelector('.hover-preview-frame');
      if (!frame) return;

     if (frame.tagName === 'IFRAME') {

    let revealed = false;

    const reveal = () => {
        if (revealed) return;

        revealed = true;

        setTimeout(() => {
            frame.classList.add('is-ready');
        }, 350);
    };

    frame.addEventListener('load', reveal, { once: true });

    setTimeout(reveal, 1200);

} else {
        const wantSound = !window.isPreviewMuted && hasEverInteracted;

        function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
// تحديث مدة الفيديو في البطاقة العادية
const syncCardDuration = () => {
    const seconds = frame.duration;

    if (!Number.isFinite(seconds) || seconds <= 0) return;

    const formatted = formatDuration(seconds);
    const videoId = foundVideo?.id || cardId;

    if (videoId) {
        updateVideoDuration(videoId, formatted);
    } else {
        const durationEl = card.querySelector('.suggested-duration');
        if (durationEl) {
            durationEl.textContent = formatted;
        }
    }

    console.log('تم استخراج مدة الفيديو:', formatted);
};

// الاستماع لتحميل معلومات الفيديو
frame.addEventListener('loadedmetadata', syncCardDuration);
frame.addEventListener('durationchange', syncCardDuration);

// إذا كانت المدة محملة مسبقاً
if (frame.readyState >= 1) {
    syncCardDuration();
}

        frame.addEventListener('timeupdate', () => {
          if (activeVideoKey === videoKey) {
            previewProgressMap[videoKey] = Math.floor(frame.currentTime);
          }
        });

        frame.addEventListener(
          'playing',
          () => {
            frame.classList.add('is-ready');
            if (wantSound) {
              syncFrameAudio(frame, false);
            }
          },
          { once: true }
        );

        frame.muted = true;
        frame.play().catch(() => {});
      }
    }, delay);
  }

  // ---- 7. مستمعو الأحداث ----
  document.addEventListener('mouseover', (e) => {
    if (window.matchMedia('(hover: none)').matches) return;
    const card = e.target.closest('.video-card, .suggested-video');
    if (card) startCardPreview(card, 10);
     
  });

  document.addEventListener('mouseout', (e) => {
    if (!window.activePreviewCard) return;
    if (!window.activePreviewCard.contains(e.relatedTarget)) {
      clearTimeout(window.previewDelayTimer);
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }
  });

  document.addEventListener(
    'click',
    (e) => {
      // أ. زر الصوت
      const muteBtn = e.target.closest('.preview-mute-btn');
      if (muteBtn) {
        e.preventDefault();
        e.stopPropagation();

        hasEverInteracted = true;
        const card = muteBtn.closest('.video-card, .suggested-video');
        const frame = card ? card.querySelector('.hover-preview-frame') : null;
        const icon = muteBtn.querySelector('i');

        const currentlyMuted = icon
          ? icon.classList.contains('fa-volume-mute')
          : window.isPreviewMuted;
        const nextMuted = !currentlyMuted;

        window.isPreviewMuted = nextMuted;

        if (icon) {
          icon.className = nextMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
        }

        syncFrameAudio(frame, nextMuted);
        return;
      }

      // ب. النقر على البطاقة لفتح النافذة العائمة وإيقاف المعاينة
      const card = e.target.closest('.video-card, .suggested-video');
      if (card) {
        clearTimeout(window.previewDelayTimer);
        saveCurrentPreviewProgress();
        stopAndRemovePreview(card);
        window.activePreviewCard = null;
      }
    },
    true
  );

 
// تنسيق المدة
function formatYTCardDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    return hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${mins}:${String(secs).padStart(2, '0')}`;
}


  // ---- 8. تصدير الدوال والمتغيرات ----
  window.previewProgressMap = previewProgressMap;
  window.syncFrameAudio = syncFrameAudio;
  window.stopAndRemovePreview = stopAndRemovePreview;
  window.startCardPreview = startCardPreview;
  window.saveCurrentPreviewProgress = saveCurrentPreviewProgress;
  window.buildPreviewHtml = buildPreviewHtml;
})();


 
       function loadSuggestedVideos(currentVideoId) {
    const suggestedVideosContainer = document.getElementById('suggestedVideos');
    if (!suggestedVideosContainer) return;

    const suggested = videos
        .filter(video => video.id !== currentVideoId)
        .slice(0, 5);

    if (suggested.length === 0) {
        suggestedVideosContainer.innerHTML = `
            <div class="empty-suggestions">
                <i class="fas fa-video-slash"></i>
                <p>لا توجد فيديوهات مقترحة</p>
            </div>
        `;
        return;
    }

    let html = '<h3>فيديوهات مقترحة</h3>';

    suggested.forEach(video => {
        const videoSrc = video.url || video.videoUrl || '';
        html += `
               <div class="suggested-video" data-video-id="${video.id}" onclick="playVideo('${video.id}')">
                  <div class="suggested-thumbnail" style="position: relative; overflow: hidden;">
                    <img src="${video.thumbnail || 'https://placehold.co'}" 
                         alt="${video.title}"
                         onerror="this.src='https://placehold.co'">
                    ${videoSrc ? `
                     
                    ` : ''}
                    <div class="suggested-duration">${video.duration || '--:--'}</div>
                </div>
                <div class="suggested-info">
                    <h4 class="suggested-title">${video.title || 'بدون عنوان'}</h4>
                    <p class="suggested-channel">${video.userName || 'مستخدم'}</p>
                    <div class="suggested-meta">
                        <span>${video.views || 0} 👁</span>
                        <span>•</span>
                        <span>${formatDate(video.createdAt)}</span>
                    </div>
                </div>
            </div>
        `;
    });

       suggestedVideosContainer.innerHTML = html;

    const suggestedCards = suggestedVideosContainer.querySelectorAll('.suggested-video');
    suggested.forEach((video, index) => {
        if (suggestedCards[index]) {
            attachHoverPreview(suggestedCards[index], '.suggested-thumbnail', video);
        }
    });
}




        function showGlobalMessage(message, type = 'info') {

            const existingMessage = document.getElementById('globalMessage');
            if (existingMessage) {
                existingMessage.remove();
            }

            const messageDiv = document.createElement('div');
            messageDiv.id = 'globalMessage';
            messageDiv.className = `global-message ${type}`;
            messageDiv.innerHTML = `
        <div class="message-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="close-message" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

            document.body.appendChild(messageDiv);

            setTimeout(() => {
                if (messageDiv.parentNode) {
                    messageDiv.remove();
                }
            }, 5000);
        }

        function showMessage(elementId, message, type = 'info') {
            const element = document.getElementById(elementId);
            if (!element) return;

            element.innerHTML = `
        <div class="message ${type}">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;

            setTimeout(() => {
                element.innerHTML = '';
            }, 5000);
        }

        function getRandomColor() {
            const colors = [
                '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57',
                '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43',
                '#ee5253', '#10ac84', '#0abde3', '#341f97', '#01a3a4'
            ];
            return colors[Math.floor(Math.random() * colors.length)];
        }

    function setupAuthStateListener() {
    auth.onAuthStateChanged((user) => {
        currentUser = user;
        console.log('🔐 حالة المستخدم:', user ? 'مسجل دخول' : 'غير مسجل');

        updateUI();

        if (user) {
            const firstLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : 'ا';
            // تحديث مبدئي إذا كانت الصورة في حساب Auth
            if (user.photoURL) {
                syncUserAvatars(user.photoURL, firstLetter);
            }

            loadUserData(user.uid);
            loadUserAvatarFromDB(); 
            if (isAdmin()) {
                // أدوات المدير
            }
        } else {
            // إعادة الأيقونات إلى الحرف الافتراضي عند تسجيل الخروج
            syncUserAvatars(null, 'ا');
        }
    });
}



        function setupEventListeners() {

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);

            document.getElementById('commentInput').addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    addComment();
                }
            });

            function isAdmin() {
                return currentUser && currentUser.uid === ADMIN_UID;
            }

         

           

            document.addEventListener('click', function(event) {
                const userDropdown = document.getElementById('userDropdown');
                const notificationsModal = document.getElementById('notificationsModal');
                const userAvatar = document.querySelector('.user-avatar');
                const notificationBtn = document.querySelector('.fa-bell').closest('.icon-btn');

                if (userDropdown && userDropdown.style.display === 'block' &&
                    !userDropdown.contains(event.target) &&
                    !userAvatar.contains(event.target)) {
                    closeUserDropdown();
                }

                if (notificationsModal && notificationsModal.style.display === 'block' &&
                    !notificationsModal.contains(event.target) &&
                    !notificationBtn.contains(event.target)) {
                    closeNotifications();
                }
            });
        }

async function registerUser() {
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;

    if (!name || !email || !password || !confirmPassword) {
        showMessage('registerMessage', 'يرجى ملء جميع الحقول', 'error');
        return;
    }
    if (!validateEmail(email)) {
        showMessage('registerMessage', 'البريد الإلكتروني غير صالح', 'error');
        return;
    }
    if (password.length < 6) {
        showMessage('registerMessage', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
        return;
    }
    if (password !== confirmPassword) {
        showMessage('registerMessage', 'كلمتا المرور غير متطابقتين', 'error');
        return;
    }

    const registerBtn = document.getElementById('registerBtn');
    const originalText = registerBtn.innerHTML;
    registerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري إنشاء الحساب...';
    registerBtn.disabled = true;

    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        await user.updateProfile({ displayName: name });

        let avatarUrl = '';
        if (selectedAvatarFile) {
            try {
                avatarUrl = await uploadToCloudinary(selectedAvatarFile, 'image');
                await user.updateProfile({ photoURL: avatarUrl });
            } catch (err) {
                console.warn('⚠️ فشل رفع الصورة الشخصية:', err);
            }
        }

        await database.ref('users/' + user.uid).set({
            name,
            email,
            avatar: avatarUrl,
            createdAt: new Date().toISOString()
        });

        showMessage('registerMessage', 'تم إنشاء الحساب بنجاح!', 'success');
        setTimeout(() => showPage('home-page'), 1500);
    } catch (error) {
        console.error('❌ خطأ في التسجيل:', error);
        let msg = 'حدث خطأ أثناء إنشاء الحساب';
        if (error.code === 'auth/email-already-in-use') msg = 'البريد الإلكتروني مستخدم بالفعل';
        else if (error.code === 'auth/weak-password') msg = 'كلمة المرور ضعيفة جداً';
        else if (error.code === 'auth/invalid-email') msg = 'البريد الإلكتروني غير صالح';
        showMessage('registerMessage', msg, 'error');
    } finally {
        registerBtn.innerHTML = originalText;
        registerBtn.disabled = false;
    }
}
        async function setUserAsAdmin(targetUserId) {
            if (!currentUser || currentUser.uid !== '8kAqTJCIQ6aloY0NmumLk12vxNg1') {
                console.error('❌ فقط المدير الرئيسي يمكنه تعيين مدراء');
                return;
            }

            try {
                await database.ref('userRoles/' + targetUserId).set(['admin']);
                console.log('✅ تم تعيين المستخدم كمدير:', targetUserId);
            } catch (error) {
                console.error('❌ خطأ في تعيين المدير:', error);
            }
        }

        async function loadUserAvatarFromDB() {
            if (!currentUser) return;
              
            try {
                const userSnapshot = await database.ref('users/' + currentUser.uid).once('value');
                if (userSnapshot.exists()) {
                    const userData = userSnapshot.val();
                    if (userData.avatar) {

                        updateAvatarInUI(userData.avatar);
                    }
                }
            } catch (error) {
                console.error('❌ خطأ في تحميل الصورة من قاعدة البيانات:', error);
            }
        }

       function updateAvatarInUI(avatarUrl) {
    const firstLetter = currentUser && currentUser.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'ا';

    const headerAvatar = document.getElementById('headerAvatarImage');
    const headerIcon = document.getElementById('headerAvatarIcon');

    if (headerAvatar && avatarUrl) {
        headerAvatar.src = avatarUrl;
        headerAvatar.style.display = 'block';
        if (headerIcon) headerIcon.style.display = 'none';
    }

    const profileAvatar = document.getElementById('profileAvatarImage');
    const profileAvatarIcon = document.querySelector('#profileAvatar i');
     
    if (profileAvatar && avatarUrl) {
        profileAvatar.src = avatarUrl;
        profileAvatar.style.display = 'block';
        if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
    }

    syncUserAvatars(avatarUrl, firstLetter);
}

function toArray(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') return Object.values(value);
    return [value];
}

        function loadUserData() {
            if (!currentUser) return;

         database.ref('users/' + currentUser.uid + '/subscriptions').on('value', (snapshot) => {
    userSubscriptions = toArray(snapshot.val());
});

database.ref('users/' + currentUser.uid + '/likedVideos').on('value', (snapshot) => {
    userLikedVideos = toArray(snapshot.val());
});
            loadNotifications();
        }

        function loadCategories() {
            database.ref('categories').once('value')
                .then((snapshot) => {
                    categories = [];
                    if (snapshot.exists()) {
                        snapshot.forEach((childSnapshot) => {
                            categories.push({
                                id: childSnapshot.key,
                                ...childSnapshot.val()
                            });
                        });
                    } else {

                        const defaultCategories = [{
                                name: 'الموسيقى',
                                color: '#ff6b6b'
                            },
                            {
                                name: 'البرمجة',
                                color: '#4ecdc4'
                            },
                            {
                                name: 'الألعاب',
                                color: '#45b7d1'
                            },
                            {
                                name: 'الرياضة',
                                color: '#96ceb4'
                            },
                            {
                                name: 'الطبخ',
                                color: '#feca57'
                            },
                            {
                                name: 'الأخبار',
                                color: '#ff9ff3'
                            },
                            {
                                name: 'المقابلات',
                                color: '#54a0ff'
                            },
                            {
                                name: 'الكوميديا',
                                color: '#5f27cd'
                            },
                            {
                                name: 'التعليم',
                                color: '#00d2d3'
                            }
                        ];

                        defaultCategories.forEach((category, index) => {
                            const categoryId = database.ref('categories').push().key;
                            database.ref('categories/' + categoryId).set({
                                name: category.name,
                                color: category.color,
                                order: index,
                                createdAt: new Date().toISOString()
                            });
                        });

                        loadCategories(); // إعادة تحميل التصنيفات بعد إضافتها
                        return;
                    }

                    updateCategoriesUI();
                })
                .catch((error) => {
                    console.error('Error loading categories:', error);
                });
        }

        function updateCategoriesUI() {

            const categoriesBar = document.getElementById('categoriesBar');
            if (categoriesBar) {

                const allBtn = categoriesBar.querySelector('.category-btn');
                categoriesBar.innerHTML = '';
                categoriesBar.appendChild(allBtn);

                categories.forEach(category => {
                    const categoryBtn = document.createElement('button');
                    categoryBtn.className = 'category-btn';
                    categoryBtn.textContent = category.name;
                    categoryBtn.setAttribute('data-category-id', category.id);
                    categoryBtn.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        this.classList.add('active');
                        filterVideosByCategory(category.id);
                    });
                    categoriesBar.appendChild(categoryBtn);
                });
            }

            const sidebarCategories = document.getElementById('sidebarCategories');
            if (sidebarCategories) {
                sidebarCategories.innerHTML = '';

                categories.forEach(category => {
                    const categoryItem = document.createElement('div');
                    categoryItem.className = 'sidebar-item';
                    categoryItem.innerHTML = `
                        <i class="fas fa-tag" style="color: ${category.color}"></i>
                        <span>${category.name}</span>
                    `;
                    categoryItem.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        const targetBtn = document.querySelector(`.category-btn[data-category-id="${category.id}"]`);
                        if (targetBtn) targetBtn.classList.add('active');
                        filterVideosByCategory(category.id);
                        setActiveSidebarItem(this);
                    });
                    sidebarCategories.appendChild(categoryItem);
                });
            }

            const videoCategorySelect = document.getElementById('videoCategory');
            if (videoCategorySelect) {
                videoCategorySelect.innerHTML = '<option value="">اختر تصنيف</option>';

                categories.forEach(category => {
                    const option = document.createElement('option');
                    option.value = category.id;
                    option.textContent = category.name;
                    videoCategorySelect.appendChild(option);
                });
            }

            updateCategoriesManagementPage();
        }

        function filterVideosByCategory(categoryId) {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '';

            if (categoryId === 'all') {
                videos.forEach(video => {
                    const videoCard = createVideoCard(video);
                    videoGrid.appendChild(videoCard);
                });
                return;
            }

            const filteredVideos = videos.filter(video => video.category === categoryId);

            if (filteredVideos.length === 0) {
                videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات في هذا التصنيف</h3>
                        <p>جرب تصنيفاً آخر أو أضف فيديوهات جديدة</p>
                    </div>
                `;
                return;
            }

            filteredVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                videoGrid.appendChild(videoCard);
            });
        }

        function addCategory() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تصنيف', 'error');
                return;
            }

            const categoryNameInput = document.getElementById('newCategoryName');
            const categoryName = categoryNameInput.value.trim();

            if (!categoryName) {
                showGlobalMessage('يرجى إدخال اسم التصنيف', 'error');
                return;
            }

            const categoryId = database.ref('categories').push().key;
            const categoryData = {
                name: categoryName,
                color: getRandomColor(),
                order: categories.length,
                createdBy: currentUser.uid,
                createdAt: new Date().toISOString()
            };

            database.ref('categories/' + categoryId).set(categoryData)
                .then(() => {
                    showGlobalMessage('تم إضافة التصنيف بنجاح', 'success');
                    categoryNameInput.value = '';
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error adding category:', error);
                    showGlobalMessage('حدث خطأ في إضافة التصنيف', 'error');
                });
        }

        function deleteCategory(categoryId) {
            if (!confirm('هل أنت متأكد من حذف هذا التصنيف؟')) {
                return;
            }

            database.ref('categories/' + categoryId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التصنيف بنجاح', 'success');
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error deleting category:', error);
                    showGlobalMessage('حدث خطأ في حذف التصنيف', 'error');
                });
        }

        function updateCategoriesManagementPage() {
            const categoriesList = document.getElementById('categoriesList');
            if (!categoriesList) return;

            categoriesList.innerHTML = '';

            categories.forEach(category => {
                const categoryTag = document.createElement('div');
                categoryTag.className = 'category-tag';
                categoryTag.innerHTML = `
                    <span>${category.name}</span>
                    <button class="delete-category" onclick="deleteCategory('${category.id}')">
                        <i class="fas fa-times"></i>
                    </button>
                `;
                categoriesList.appendChild(categoryTag);
            });
        }

        function loadVideos() {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            database.ref('videos').orderByChild('createdAt').limitToLast(50).once('value')
                .then((snapshot) => {
                    videoGrid.innerHTML = '';
                    if (!snapshot.exists()) {
                        videos = [];
                        videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>كن أول من يضيف فيديو إلى المنصة</p>
                    </div>`;
                        return;
                    }

                    videos = [];
                    snapshot.forEach(child => {
                        videos.push({
                            id: child.key,
                            ...child.val()
                        });
                    });
                    videos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

                    videos.forEach(video => {
                        const card = createVideoCard(video);
                        if (card) videoGrid.appendChild(card);
                    });

                })
                .catch(error => {
                    console.error('❌ خطأ في تحميل الفيديوهات:', error);
                    videoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل الفيديوهات</h3>
                    <p>يرجى المحاولة مرة أخرى</p>
                </div>`;
                });
        }

 

function playVideo(videoId, fastMode = false) {
  clearTimeout(previewDelayTimer);
if (activePreviewCard) {
    stopAndRemovePreview(activePreviewCard);
    activePreviewCard = null;
}

 const video = videos.find(v => String(v.id) === String(videoId));

if (video && video.userId) {
    loadViewedChannelAvatar(
        video.userId,
        video.userName || 'ا'
    );
}

    currentPlayingVideo = video;

    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');
 
    const videoIframeContainer = document.getElementById('videoIframeContainer');
    const videoTitle = document.getElementById('videoTitle');
    const videoTitlelarge = document.getElementById('videoTitlelarge'); 
    const videoViews = document.getElementById('videoViews');
    const channelName = document.getElementById('channelName');
    const channelAvatar = document.getElementById('channelAvatar');
    const channelSubs = document.getElementById('channelSubs');
    const videoDescription = document.getElementById('videoDescription');
    const likeCount = document.getElementById('likeCount');
    const dislikeCount = document.getElementById('dislikeCount');
    const likeBtn = document.getElementById('likeBtn');
    const dislikeBtn = document.getElementById('dislikeBtn');
    const subscribeBtn = document.getElementById('subscribeBtn');

    videoTitlelarge.textContent = video.title || 'بدون عنوان '; 
    videoTitle.textContent = video.title || 'بدون عنوان';
    videoViews.textContent = `${video.views || 0} 👁`;
    channelName.textContent = video.userName || 'مستخدم';
    channelAvatar.textContent = video.userName ? video.userName.charAt(0) : 'U';
    channelSubs.textContent = `${video.subscribers || '0'} مشترك`;
    videoDescription.textContent = video.description || 'لا يوجد وصف';
    likeCount.textContent = video.likes || 0;
    dislikeCount.textContent = video.dislikes || 0;

    const isLiked = currentUser && userLikedVideos.includes(video.id);
    const isDisliked = currentUser && video.dislikesBy && video.dislikesBy[currentUser.uid];
    const isSubscribed = currentUser && userSubscriptions.includes(video.userId);

    likeBtn.classList.toggle('active', isLiked);
    dislikeBtn.classList.toggle('active', isDisliked);
    subscribeBtn.classList.toggle('subscribed', isSubscribed);
    subscribeBtn.textContent = isSubscribed ? 'مشترك' : 'اشتراك';

    // إظهار نافذة المشغل أولاً قبل تشغيل الفيديو
    if (!fastMode) {
        videoIframeContainer.classList.add('loading');
        videoPlayer.style.display = 'block';
        setTimeout(() => videoPlayer.classList.add('show'), 10);
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleEscapeKey);
    }

    // التبديل بين مشغل كلاوديناري (video) ومشغل يوتيوب (iframe)
 const isCloudinary = video.platform === 'cloudinary' || (video.url && video.url.includes('cloudinary.com'));

    if (isCloudinary && cloudinaryPlayer) {
        // إيقاف يوتيوب تماماً
        videoIframe.src = 'about:blank';
        videoIframe.style.display = 'none';

        // تشغيل كلاوديناري مع إمكانية الكتم والتحكم الكامل
        cloudinaryPlayer.style.display = 'block';
        cloudinaryPlayer.src = video.url;
        cloudinaryPlayer.muted = false;
        cloudinaryPlayer.onloadeddata = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.onerror = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.play().catch(() => {});
    } else {
        // إيقاف كلاوديناري تماماً
        if (cloudinaryPlayer) {
            cloudinaryPlayer.pause();
            cloudinaryPlayer.muted = true;
            cloudinaryPlayer.src = '';
            cloudinaryPlayer.style.display = 'none';
        }

        // تشغيل يوتيوب
        videoIframe.style.display = 'block';
        videoIframe.src = getVideoEmbedUrl(video) || 'about:blank';
        videoIframe.onload = () => videoIframeContainer.classList.remove('loading');
        videoIframe.onerror = () => videoIframeContainer.classList.remove('loading');
    }

    // تحديث المشاهدات وتسجيل السجل
    if (video.id) {

        const viewsRef = database.ref(
            `videos/${video.id}/views`
        );

        viewsRef.transaction(
            currentViews => {
                return (Number(currentViews) || 0) + 1;
            },
            (error, committed, snapshot) => {

                if (error) {
                    console.error('❌ خطأ تحديث المشاهدات:', error);
                    return;
                }

                if (!committed) return;

                const newViews = Number(snapshot.val()) || 0;

                video.views = newViews;

                if (videoViews) {
                    videoViews.textContent = `${newViews} 👁`;
                }
            }
        );

        // تسجيل سجل المشاهدة
        if (!fastMode && currentUser) {
            database.ref(
                `users/${currentUser.uid}/history/${video.id}`
            ).set({
                watchedAt: Date.now()
            }).catch(error => {
                console.error('خطأ في حفظ سجل المشاهدة:', error);
            });
        }
    }

    // تحميل الفيديوهات المقترحة والتعليقات
    loadSuggestedVideos(video.id);
    loadComments(video.id);

    if (fastMode) {
        const videoContent = document.querySelector(
            '.video-player-content'
        );

        if (videoContent) {
            videoContent.scrollTop = 0;
        }
    }

}
   

 
 function getVideoEmbedUrl(video) {
    if (!video) return 'about:blank';

    if (video.platform === 'youtube' && video.videoId) {
        return `https://www.youtube.com/embed/${video.videoId}?autoplay=1&enablejsapi=1`;
    }

    if (video.platform === 'cloudinary' && video.url) {
        return video.url;
    }

    if (video.url) {
        const url = video.url;
        let id = null;

        if (url.includes('youtu.be/')) {
            id = url.split('youtu.be/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/shorts/')) {
            id = url.split('youtube.com/shorts/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/embed/')) {
            id = url.split('youtube.com/embed/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com')) {
            id = url.split('v=')[1]?.split(/[?&#]/)[0];
            if (!id) return url; // youtube.com but no recognizable video id
        }

        if (id) {
            return `https://www.youtube.com/embed/${id}?autoplay=1&enablejsapi=1`;
        }
        return url;
    }

    return 'about:blank';
}
        function updateVideoPlayerData(video) {
            
             
            loadSuggestedVideos(video.id);
            loadComments(video.id);

            setTimeout(() => preloadNextVideos(), 1000);
        }

        function incrementVideoViews(videoId) {
            if (videoId) {
                const newViews = (videos.find(v => v.id === videoId)?.views || 0) + 1;
                database.ref('videos/' + videoId).update({
                    views: newViews
                });
            }
        }

       

        function loadComments(videoId) {
            const commentsList = document.getElementById('commentsList');
            if (!commentsList || !videoId) return;

            commentsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التعليقات...</p></div>';

            database.ref('comments/' + videoId).orderByChild('createdAt').limitToLast(20)
                .once('value')
                .then((snapshot) => {
                    commentsList.innerHTML = '';

                    if (!snapshot.exists()) {
                        commentsList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-comment-slash"></i>
                        <h3>لا توجد تعليقات</h3>
                        <p>كن أول من يعلق على هذا الفيديو</p>
                    </div>
                `;
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const comment = childSnapshot.val();
                        const commentElement = createCommentElement(comment);
                        commentsList.appendChild(commentElement);
                    });
                })
                .catch((error) => {
                    console.error('Error loading comments:', error);
                    commentsList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل التعليقات</h3>
                </div>
            `;
                });
        }

        function createCommentElement(comment) {
    const commentDiv = document.createElement('div');
    commentDiv.className = 'comment';

    const canDelete = canDeleteComment(comment);
    const isAdminComment = isAdmin();

    // التحقق من وجود صورة للمعلّق (أو أخذ صورتك فوراً إذا كان التعليق لك)
    const isCurrentUser = typeof currentUser !== 'undefined' && currentUser && comment.userId === currentUser.uid;
    const headerImg = document.getElementById('headerAvatarImage');
    const currentUserAvatar = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const avatarUrl = comment.userAvatar || comment.avatar || (isCurrentUser ? currentUserAvatar : null);
    const fallbackLetter = comment.userName ? comment.userName.charAt(0).toUpperCase() : 'U';

    const avatarContent = avatarUrl
        ? `<img src="${avatarUrl}" alt="${comment.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : fallbackLetter;

    commentDiv.innerHTML = `
        <div class="comment-avatar" data-user-id="${comment.userId || ''}">${avatarContent}</div>
        <div class="comment-content">
            <div class="comment-header">
                <div class="comment-author">${comment.userName || 'مستخدم'} 
                    ${isAdminComment ? '<span style="color: #ff4757; margin-right: 5px;"><i class="fas fa-crown"></i></span>' : ''}
                </div>
                <div class="comment-time">${formatDate(comment.createdAt)}</div>
            </div>
            <div class="comment-text">${comment.text}</div>
            <div class="comment-actions">
                <button class="comment-action" onclick="likeComment('${comment.id}')">
                    <i class="far fa-thumbs-up"></i> أعجبني
                </button>
                <button class="comment-action" onclick="replyToComment('${comment.id}')">
                    رد
                </button>
            </div>
        </div>
        ${canDelete ? `
        <button class="delete-comment-btn" onclick="deleteComment('${comment.id}')" title="${isAdmin() ? 'حذف كمدير' : 'حذف التعليق'}">
            <i class="fas fa-times"></i>
        </button>
        ` : ''}
    `;

    return commentDiv;
}


        function addComment() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تعليق', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const commentInput = document.getElementById('commentInput');
            const text = commentInput.value.trim();

            if (!text) {
                showGlobalMessage('يرجى كتابة تعليق', 'error');
                return;
            }

            const commentId = database.ref().child('comments').push().key;
            const comment = {
                id: commentId,
                videoId: currentPlayingVideo.id,
                userId: currentUser.uid,
                userName: currentUser.displayName || 'مستخدم',
                text: text,
                createdAt: new Date().toISOString(),
                likes: 0
            };

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).set(comment)
                .then(() => {
                    commentInput.value = '';
                    loadComments(currentPlayingVideo.id);

                    if (currentPlayingVideo.userId !== currentUser.uid) {
                        sendNotification(
                            currentPlayingVideo.userId,
                            'comment',
                            `${currentUser.displayName} علق على فيديوك "${currentPlayingVideo.title}"`,
                            currentPlayingVideo.id
                        );
                    }
                })
                .catch((error) => {
                    console.error('Error adding comment:', error);
                    showGlobalMessage('حدث خطأ في إضافة التعليق', 'error');
                });
        }

function toggleComments() {
    const content = document.getElementById('commentsContent');
    const button = document.getElementById('commentsToggleBtn');

    if (!content || !button) return;

    const isHidden = !content.hidden;

    content.hidden = isHidden;

    button.textContent = isHidden ? 'إظهار' : 'إخفاء';

    button.setAttribute(
        'aria-expanded',
        String(!isHidden)
    );
}

        function showVideoInfo(videoId) {
            if (!isAdmin()) return;

            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const videoInfo = `
        معلومات الفيديو:
        - المعرف: ${video.id}
        - العنوان: ${video.title}
        - المستخدم: ${video.userName} (${video.userId})
        - المشاهدات: ${video.views || 0}
        - الإعجابات: ${video.likes || 0}
        - تاريخ الإضافة: ${new Date(video.createdAt).toLocaleString()}
    `;

            alert(videoInfo);
        }

function createVideoCard(video) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card';
    videoCard.setAttribute('data-video-id', String(video.id));

    const activeUser = auth.currentUser || currentUser;
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const adminUser = typeof isAdmin === 'function' ? isAdmin() : false;
    const canDelete = isOwner || adminUser;

    const isLiked = activeUser && Array.isArray(userLikedVideos) && userLikedVideos.includes(video.id);
    const defaultThumb = 'https://placehold.co';

    // تحديد صورة صاحب القناة (من بيانات الفيديو أو من صورة الهيدر إذا كان الفيديو لك)
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    videoCard.innerHTML = `
        <div class="video-thumbnail" style="position: relative; overflow: hidden;">
            <img class="thumb-img" src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}" 
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
             <div class="suggested-duration">${video.duration || '--:--'}</div>
            <div class="video-play-overlay">
                <button class="play-card-btn" onclick="event.stopPropagation(); playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
            </div>
            ${canDelete ? `
            <div class="video-actions-menu">
                <button class="video-action-btn" onclick="event.stopPropagation(); deleteVideo('${video.id}')" title="حذف الفيديو">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ` : ''}
        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span>${video.views || 0} 👁</span>
                    <span>•</span>
                    <span>${typeof formatDate === 'function' ? formatDate(video.createdAt) : ''}</span>
                    ${isLiked ? '<span>•</span><span><i class="fas fa-thumbs-up" style="color: var(--primary-color);"></i></span>' : ''}
                </div>
            </div>
        </div>
    `;

    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });

    return videoCard;
}

(function setupVideoCardAvatars() {

    // ذاكرة مؤقتة لصور القنوات
    const cache = window.publicAvatarCache ||
        (window.publicAvatarCache = new Map());

    async function updateCardAvatar(card) {
        if (!card || !card.isConnected) return;

        const avatar = card.querySelector('.channel-avatar');
        if (!avatar) return;

        const userId = avatar.dataset.userId;
        if (!userId) return;

        try {
            let request = cache.get(userId);

            if (!request) {
                request = database
                    .ref(`publicProfiles/${userId}/avatar`)
                    .once('value')
                    .then(snapshot => snapshot.val() || '')
                    .catch(error => {
                        cache.delete(userId);
                        throw error;
                    });

                cache.set(userId, request);
            }

            const imageUrl = await request;

            if (!imageUrl || !card.isConnected) return;

            const currentAvatar = card.querySelector('.channel-avatar');

            if (!currentAvatar) return;

            // إنشاء الصورة دون التأثير على البطاقة
            const img = new Image();

            img.alt = 'صورة صاحب القناة';

            img.onload = () => {
                if (!card.isConnected) return;

                const target = card.querySelector('.channel-avatar');

                if (target && target.dataset.userId === userId) {
                    target.replaceChildren(img);
                }
            };

            img.src = imageUrl;

        } catch (error) {
            console.warn('تعذر تحميل صورة صاحب الفيديو:', userId, error);
        }
    }

    function scanCards(root) {
        if (!root) return;

        if (root.nodeType === 1 && root.matches('.video-card')) {
            updateCardAvatar(root);
        }

        if (root.querySelectorAll) {
            root.querySelectorAll('.video-card').forEach(updateCardAvatar);
        }
    }

    // مراقبة إنشاء بطاقات الفيديو الجديدة
    if (window.videoCardAvatarObserver) {
        window.videoCardAvatarObserver.disconnect();
    }

    window.videoCardAvatarObserver = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(scanCards);
        });
    });

    window.videoCardAvatarObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    // تحديث البطاقات الموجودة مسبقاً
    document.querySelectorAll('.video-card').forEach(updateCardAvatar);

    console.log('✅ تم تفعيل تحديث صور أصحاب الفيديوهات');

})();


function updateVideoDuration(videoId, formattedDuration) {
    if (
        !videoId ||
        !formattedDuration ||
        formattedDuration === '--:--' ||
        formattedDuration === '0:00'
    ) return;

    const id = String(videoId);

    // تحديث بيانات الفيديو
    const videoObj = Array.isArray(videos)
        ? videos.find(v => String(v.id) === id)
        : null;

    if (videoObj) {
        videoObj.duration = formattedDuration;
    }

    // تحديث البطاقة العادية والمقترحة
    document.querySelectorAll(
        '.video-card[data-video-id], .suggested-video[data-video-id]'
    ).forEach(card => {

        if (String(card.dataset.videoId) !== id) return;

        const durationEl = card.querySelector(
            '.video-duration, .suggested-duration'
        );

        if (durationEl) {
            durationEl.textContent = formattedDuration;
        }
    });

    console.log('✅ تم تحديث المدة:', id, formattedDuration);
}


function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach(v => {
        v.pause();
        v.muted = true;
        v.src = '';
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach(el => el.remove());
}


        function showVideoActions(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const isAdminUser = isAdmin();
            const isOwner = currentUser && video.userId === currentUser.uid;

            let message = '';
            if (isAdminUser && !isOwner) {
                message = 'حذف فيديو كمدير';
            } else if (isOwner) {
                message = 'حذف فيديو';
            } else {
                return;
            }

            if (confirm(`${message} - "${video.title}"`)) {
                deleteVideo(videoId);
            }
        }

        function likeComment(commentId) {

            showGlobalMessage('تم الإعجاب بالتعليق', 'success');
        }

        function replyToComment(commentId) {

            showGlobalMessage('سيتم تفعيل خاصية الرد قريباً', 'info');
        }


        function handleEscapeKey(e) {
            if (e.key === 'Escape') {
                closeVideoPlayer();
            }
        }

        function deleteComment(commentId) {
            if (!currentPlayingVideo) return;

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).once('value')
                .then((snapshot) => {
                    if (!snapshot.exists()) {
                        showGlobalMessage('التعليق غير موجود', 'error');
                        return;
                    }

                    const comment = snapshot.val();

                    if (!canDeleteComment(comment)) {
                        showGlobalMessage('ليس لديك صلاحية حذف هذا التعليق', 'error');
                        return;
                    }

                    const isAdminUser = isAdmin();
                    const isOwner = comment.userId === currentUser.uid;

                    let message = 'هل أنت متأكد من حذف هذا التعليق؟';
                    if (isAdminUser && !isOwner) {
                        message = 'حذف التعليق كمدير - هل أنت متأكد؟';
                    }

                    if (!confirm(message)) {
                        return;
                    }

                    return database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove();
                })
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('Error deleting comment:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function toggleSubscribe() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول للاشتراك في القنوات', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const userSubsRef = database.ref('users/' + currentUser.uid + '/subscriptions');
            const isSubscribed = userSubscriptions.includes(currentPlayingVideo.userId);
            const subscribeBtn = document.getElementById('subscribeBtn');

            if (isSubscribed) {

                subscribeBtn.classList.remove('subscribed');
                subscribeBtn.textContent = 'اشتراك';
                subscribeBtn.style.background = 'var(--primary-color)';

                userSubsRef.transaction((subs) => {
                    if (subs) {
                        const index = subs.indexOf(currentPlayingVideo.userId);
                        if (index > -1) {
                            subs.splice(index, 1);
                        }
                    }
                    return subs;
                }).then(() => {

                    const index = userSubscriptions.indexOf(currentPlayingVideo.userId);
                    if (index > -1) {
                        userSubscriptions.splice(index, 1);
                    }
                    showGlobalMessage('تم إلغاء الاشتراك', 'info');
                });

            } else {

                subscribeBtn.classList.add('subscribed');
                subscribeBtn.textContent = 'مشترك';
                subscribeBtn.style.background = '#606060';

                userSubsRef.transaction((subs) => {
                    if (!subs) {
                        subs = [];
                    }
                    if (!subs.includes(currentPlayingVideo.userId)) {
                        subs.push(currentPlayingVideo.userId);
                    }
                    return subs;
                }).then(() => {

                    if (!userSubscriptions.includes(currentPlayingVideo.userId)) {
                        userSubscriptions.push(currentPlayingVideo.userId);
                    }
                    showGlobalMessage('تم الاشتراك في القناة', 'success');
                });
            }
        }

        function updateLikeCounter(videoId, newCount) {
            if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                const likeCount = document.getElementById('likeCount');
                if (likeCount) {
                    likeCount.textContent = newCount;
                }
            }

            const videoCard = document.querySelector(`[data-video-id="${videoId}"]`);
            if (videoCard) {
                const metaElement = videoCard.querySelector('.video-meta');
                if (metaElement) {


                }
            }
        }

        function setupRealtimeListeners() {

            database.ref('videos').on('child_changed', (snapshot) => {
                const videoData = snapshot.val();
                updateLikeCounter(snapshot.key, videoData.likes || 0);
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            setupRealtimeListeners();
        });

        function sendNotification(userId, type, message, videoId) {
            const notificationId = database.ref().child('notifications').push().key;
            const notification = {
                id: notificationId,
                userId: userId,
                type: type,
                message: message,
                videoId: videoId,
                read: false,
                createdAt: new Date().toISOString()
            };

            database.ref('notifications/' + userId + '/' + notificationId).set(notification);
        }

        function loadNotifications() {
            if (!currentUser) return;

            const notificationsList = document.getElementById('notificationsList');
            if (!notificationsList) return;

            notificationsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التنبيهات...</p></div>';

            database.ref('notifications/' + currentUser.uid).orderByChild('createdAt').limitToLast(10)
                .once('value')
                .then((snapshot) => {
                    notificationsList.innerHTML = '';
                    unreadNotificationsCount = 0;

                    if (!snapshot.exists()) {
                        notificationsList.innerHTML = `
                            <div class="empty-state">
                                <i class="fas fa-bell-slash"></i>
                                <h3>لا توجد تنبيهات</h3>
                            </div>
                        `;
                        updateNotificationBadge();
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const notification = childSnapshot.val();
                        if (!notification.read) {
                            unreadNotificationsCount++;
                        }
                        const notificationElement = createNotificationElement(notification);
                        notificationsList.appendChild(notificationElement);
                    });

                    updateNotificationBadge();
                })
                .catch((error) => {
                    console.error('Error loading notifications:', error);
                    notificationsList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-exclamation-triangle"></i>
                            <h3>حدث خطأ في تحميل التنبيهات</h3>
                        </div>
                    `;
                });
        }

        function updateNotificationBadge() {
            const badge = document.getElementById('notificationBadge');
            if (badge) {
                if (unreadNotificationsCount > 0) {
                    badge.textContent = unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount;
                    badge.style.display = 'flex';
                } else {
                    badge.style.display = 'none';
                }
            }
        }

        function createNotificationElement(notification) {
            const notificationDiv = document.createElement('div');
            notificationDiv.className = `notification ${notification.read ? '' : 'unread'}`;

            const icon = notification.type === 'like' ? 'fa-thumbs-up' :
                notification.type === 'comment' ? 'fa-comment' : 'fa-bell';

            notificationDiv.innerHTML = `
                <div class="notification-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-text">${notification.message}</div>
                    <div class="notification-time">${formatDate(notification.createdAt)}</div>
                </div>
                <button class="delete-notification-btn" onclick="event.stopPropagation(); deleteNotification('${notification.id}')">
                    <i class="fas fa-times"></i>
                </button>
            `;

            notificationDiv.addEventListener('click', () => {

                database.ref('notifications/' + currentUser.uid + '/' + notification.id).update({
                    read: true
                });

                if (notification.videoId) {
                    playVideo(notification.videoId);
                    closeNotifications();
                }
            });

            return notificationDiv;
        }

        function deleteNotification(notificationId) {
            if (!currentUser) return;

            database.ref('notifications/' + currentUser.uid + '/' + notificationId).remove()
                .then(() => {
                    loadNotifications();
                })
                .catch((error) => {
                    console.error('Error deleting notification:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيه', 'error');
                });
        }

        function clearAllNotifications() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع التنبيهات؟')) {
                return;
            }

            database.ref('notifications/' + currentUser.uid).remove()
                .then(() => {
                    loadNotifications();
                    showGlobalMessage('تم حذف جميع التنبيهات', 'success');
                })
                .catch((error) => {
                    console.error('Error clearing notifications:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيهات', 'error');
                });
        }

        function toggleNotifications() {
            const modal = document.getElementById('notificationsModal');
            if (modal.style.display === 'block') {
                closeNotifications();
            } else {
                if (currentUser) {
                    loadNotifications();
                    modal.style.display = 'block';
                    setTimeout(() => {
                        document.addEventListener('click', closeNotificationsOnClickOutside);
                    }, 100);
                } else {
                    showGlobalMessage('يجب تسجيل الدخول لعرض التنبيهات', 'error');
                }
            }
        }

        function closeNotifications() {
            const modal = document.getElementById('notificationsModal');
            modal.style.display = 'none';
            document.removeEventListener('click', closeNotificationsOnClickOutside);
        }

        function closeNotificationsOnClickOutside(event) {
            const modal = document.getElementById('notificationsModal');
            const bellBtn = document.querySelector('.fa-bell').closest('.icon-btn');

            if (modal && !modal.contains(event.target) && !bellBtn.contains(event.target)) {
                closeNotifications();
            }
        }

        function showAddVideoModal() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة فيديو', 'error');
                return;
            }

            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'block';
        }

        function closeAddVideoModal() {
            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'none';
            document.getElementById('addVideoMessage').innerHTML = '';
            document.getElementById('videoUrl').value = '';
            document.getElementById('videoTitle').value = '';
            document.getElementById('videoDescription').value = '';
        }

        async function addVideo() {
    // 1) التحقق من تسجيل الدخول
    if (typeof currentUser === 'undefined' || !currentUser) {
        showMessage('addVideoMessage', 'يجب تسجيل الدخول لإضافة فيديو', 'error');
        return;
    }

    // 2) قراءة الحقول بأمان
    const source = document.querySelector('input[name="videoSource"]:checked')?.value || 'youtube';
    const titleInput = document.querySelector('#addVideoModal #videoTitle') || document.getElementById('videoTitle');
    const title = (titleInput?.value ?? '').toString().trim();
    const description = (document.getElementById('videoDescription')?.value ?? '').toString().trim();
    const category = document.getElementById('videoCategory')?.value || 'general';

    if (!title) {
        showMessage('addVideoMessage', 'يرجى إدخال عنوان الفيديو', 'error');
        return;
    }

    // 3) تعطيل الزر
    const addBtn = document.querySelector('#addVideoModal .btn-primary');
    if (!addBtn) {
        showMessage('addVideoMessage', 'تعذر العثور على زر الإضافة', 'error');
        return;
    }
    const originalText = addBtn.innerHTML;
    addBtn.disabled = true;

    try {
        // 4) البيانات الأساسية
        let videoData = {
            title,
            description,
            userId: currentUser.uid,
            userName: currentUser.displayName || 'مستخدم',
            views: 0,
            likes: 0,
            dislikes: 0,
            category,
            createdAt: new Date().toISOString(),
            duration: '--:--'
        };

        // 5) حسب المصدر
        if (source === 'youtube') {
            const url = (document.getElementById('videoUrl')?.value ?? '').trim();
            if (!url) throw new Error('يرجى إدخال رابط YouTube');

            const ytMatch = url.match(
                /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
            );
            const videoId = ytMatch ? ytMatch[1] : null;
            if (!videoId) throw new Error('رابط YouTube غير صالح');

            videoData = {
                ...videoData,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                videoId,
                platform: 'youtube',
                thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
            };

        } else { // Cloudinary
            const fileInput = document.getElementById('videoFileInput');
            const file = fileInput?.files?.[0];
            if (!file) throw new Error('يرجى اختيار ملف فيديو');
            if (!file.type.startsWith('video/')) throw new Error('الملف المختار ليس فيديو');

            const progressEl = document.getElementById('videoUploadProgress');
            addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الرفع...';
            showMessage('addVideoMessage', 'جاري رفع الفيديو إلى Cloudinary...', 'info');

           const result = await uploadToCloudinary(
    file,
    'video',
    (percent) => {
        if (progressEl) progressEl.textContent = `نسبة الرفع: ${percent}%`;
        addBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${percent}%`;
    }
);
            const durationText = result.duration
                ? `${Math.floor(result.duration / 60)}:${String(Math.floor(result.duration % 60)).padStart(2, '0')}`
                : '--:--';

            videoData = {
                ...videoData,
                url: result.secureUrl,
                videoId: result.publicId,
                platform: 'cloudinary',
                thumbnail: result.thumbnail,
                resourceType: 'video',
                duration: durationText
            };
        }

        // 6) الحفظ في قاعدة البيانات
        const videoRef = database.ref('videos').push();
        await videoRef.set(videoData);

        // 7) نجاح
        showMessage('addVideoMessage', 'تم رفع وإضافة الفيديو بنجاح!', 'success');
        setTimeout(() => {
            const progressEl = document.getElementById('videoUploadProgress');
            if (progressEl) progressEl.textContent = '';
            if (typeof closeAddVideoModal === 'function') closeAddVideoModal();
            if (typeof loadVideos === 'function') loadVideos();
        }, 1500);

    } catch (error) {
        console.error('❌ خطأ في إضافة الفيديو:', error);
        showMessage('addVideoMessage', error.message || 'حدث خطأ في إضافة الفيديو', 'error');
    } finally {
        addBtn.innerHTML = originalText;
        addBtn.disabled = false;
    }
}

        function deleteVideo(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            if (!canDeleteVideo(video)) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            const message = isAdmin() && currentUser.uid !== video.userId ?
                'هل أنت متأكد من حذف هذا الفيديو كمدير؟' :
                'هل أنت متأكد من حذف هذا الفيديو؟';

            if (!confirm(message)) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function deleteAllMyVideos() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع فيديوهاتك؟ لا يمكن التراجع عن هذا الإجراء.')) {
                return;
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);

            if (userVideos.length === 0) {
                showGlobalMessage('لا توجد فيديوهات لحذفها', 'info');
                return;
            }

            let deletePromises = userVideos.map(video =>
                database.ref('videos/' + video.id).remove()
            );

            Promise.all(deletePromises)
                .then(() => {
                    showGlobalMessage('تم حذف جميع فيديوهاتك بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && userVideos.some(v => v.id === currentPlayingVideo.id)) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('Error deleting all videos:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديوهات', 'error');
                });
        }

        function showLikedVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الفيديوهات المعجبة', 'error');
                return;
            }

            showPage('liked-videos-page');
            const grid = document.getElementById('likedVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const likedVideos = videos.filter(video => userLikedVideos.includes(video.id));

            if (likedVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-thumbs-up"></i>
                        <h3>لا توجد فيديوهات معجبة</h3>
                        <p>سيظهر هنا الفيديوهات التي تعجب بها</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            likedVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showMyVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض فيديوهاتك', 'error');
                return;
            }

            showPage('my-videos-page');
            const grid = document.getElementById('myVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const myVideos = videos.filter(video => video.userId === currentUser.uid);

            if (myVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>يمكنك إضافة فيديوهات جديدة باستخدام زر الكاميرا</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            myVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showProfile() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الملف الشخصي', 'error');
                return;
            }

            showPage('profile-page');

            document.getElementById('profileName').textContent = currentUser.displayName || 'مستخدم';
            document.getElementById('profileEmail').textContent = currentUser.email;

            const profileAvatar = document.getElementById('profileAvatarImage');
            const profileAvatarIcon = document.querySelector('#profileAvatar i');

            if (currentUser.photoURL) {
                profileAvatar.src = currentUser.photoURL;
                profileAvatar.style.display = 'block';
                profileAvatarIcon.style.display = 'none';
            } else {
                profileAvatar.style.display = 'none';
                profileAvatarIcon.style.display = 'block';
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);
            document.getElementById('videosCount').textContent = userVideos.length;

            let totalLikes = 0;
            userVideos.forEach(video => {
                totalLikes += video.likes || 0;
            });
            document.getElementById('likesCount').textContent = totalLikes;

            document.getElementById('subscribersCount').textContent = '0';
        }

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
}
        function setActiveSidebarItem(element) {
            document.querySelectorAll('.sidebar-item').forEach(item => {
                item.classList.remove('active');
            });
            element.classList.add('active');
        }

        

         
       
        function formatDate(dateString) {
    if (!dateString) return 'Unknown date';

    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;

    const weeks = Math.floor(diffDays / 7);
    if (diffDays < 30) return `${weeks} week${weeks > 1 ? 's' : ''} ago`;

    const months = Math.floor(diffDays / 30);
    if (diffDays < 365) return `${months} month${months > 1 ? 's' : ''} ago`;

    const years = Math.floor(diffDays / 365);
    return `${years} year${years > 1 ? 's' : ''} ago`;
}


       function showPage(pageId) {
    console.log('🔄 جاري إظهار الصفحة:', pageId);

       const allPages = [
        'home-page',
        'trending-page',
        'subscriptions-page',
        'Maktaba-page',           
        'history-page',
        'watch-later-page',
        'profile-page',
        'liked-videos-page',
        'my-videos-page',
        'login-page',
        'register-page'
    ];


    allPages.forEach(page => {
        const pageElement = document.getElementById(page);
        if (pageElement) {
            pageElement.style.display = 'none';
            pageElement.classList.remove('active');
            console.log('👻 أخفيت:', page);
        }
    });

    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.style.display = 'block';
        targetPage.classList.add('active');
        console.log('🎯 أظهرت:', pageId);

        if (pageId !== 'login-page' && pageId !== 'register-page') {
            const mainContent = document.getElementById('mainContent');
            if (mainContent) {
                mainContent.style.display = 'block';
            }
        }
    }

    if (typeof closeUserDropdown === 'function') closeUserDropdown();
    if (typeof closeNotifications === 'function') closeNotifications();
}


        function toggleSidebar() {
            const sidebar = document.getElementById('sidebar');
            const mainContent = document.getElementById('mainContent');

            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('expanded');
        }

      function closeVideoPlayer() {
    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');

    if (cloudinaryPlayer) {
        cloudinaryPlayer.pause();
        cloudinaryPlayer.muted = true;
        cloudinaryPlayer.src = '';
    }

    if (videoIframe) {
        videoIframe.src = 'about:blank';
    }

    videoPlayer.classList.remove('show');

    setTimeout(() => {
        videoPlayer.style.display = 'none';
        document.body.style.overflow = 'auto';
        currentPlayingVideo = null;
        document.removeEventListener('keydown', handleEscapeKey);
    }, 300);
}



        function toggleUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                if (dropdown.style.display === 'block') {
                    dropdown.style.display = 'none';
                } else {
                    dropdown.style.display = 'block';

                    setTimeout(() => {
                        document.addEventListener('click', closeDropdownOnClickOutside);
                    }, 100);
                }
            }
        }

        function closeDropdownOnClickOutside(event) {
            const dropdown = document.getElementById('userDropdown');
            const avatar = document.querySelector('.user-avatar');

            if (dropdown && !dropdown.contains(event.target) && !avatar.contains(event.target)) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeAllDropdowns(event) {
            closeUserDropdown();
            closeNotifications();
        }

      
async function loginUser() {
    const msgBox = document.getElementById('loginMessage');
    
    try {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            if (typeof showMessage === 'function') {
                showMessage('loginMessage', 'يرجى ملء جميع الحقول المطلوبة', 'error');
            } else if (msgBox) {
                msgBox.style.display = 'block';
                msgBox.innerText = 'يرجى ملء جميع الحقول المطلوبة';
            }
            return;
        }

        // التحقق من وجود Firebase
        if (typeof auth === 'undefined') {
            throw new Error('متغير auth غير معرّف! تأكد من تهيئة Firebase قبل هذا الكود.');
        }

        const loginBtn = document.getElementById('loginBtn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري تسجيل الدخول...';
        loginBtn.disabled = true;

        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        if (typeof database !== 'undefined') {
            await database.ref('users/' + user.uid).update({
                lastLogin: new Date().toISOString()
            });
        }

        showMessage('loginMessage', 'تم تسجيل الدخول بنجاح!', 'success');

        setTimeout(() => {
            showPage('home-page');
        }, 1500);

    } catch (error) {
        // إظهار الخطأ الحقيقي مباشرة على الشاشة
        if (msgBox) {
            msgBox.style.display = 'block';
            msgBox.style.color = 'red';
            msgBox.innerText = 'السبب التقني: ' + (error.code || '') + ' - ' + error.message;
        } else {
            alert('خطأ: ' + error.message);
        }
    } finally {
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn) {
            loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> تسجيل الدخول';
            loginBtn.disabled = false;
        }
    }
}

        function logout() {
            auth.signOut()
                .then(() => {
                    showGlobalMessage('تم تسجيل الخروج بنجاح', 'success');
                    showPage('home-page');
                })
                .catch((error) => {
                    console.error('❌ خطأ في تسجيل الخروج:', error);
                    showGlobalMessage('حدث خطأ أثناء تسجيل الخروج', 'error');
                });
        }

        function updateUI() {
            const isLoggedIn = !!currentUser;

            document.getElementById('loginDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('registerDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('profileDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('myVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('likedVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('logoutDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.querySelector('.user-dropdown-divider').style.display = isLoggedIn ? 'block' : 'none';

            if (isAdmin()) {
                const userAvatar = document.querySelector('.user-avatar');
                userAvatar.style.border = '2px solid #ff4757';
                userAvatar.title = 'مدير النظام';

                const adminItem = document.getElementById('adminDropdownBtn') || createAdminDropdownItem();
                adminItem.style.display = 'block';
            }

            updateHeaderAvatar();
        }

        function createAdminDropdownItem() {
            const adminItem = document.createElement('div');
            adminItem.id = 'adminDropdownBtn';
            adminItem.className = 'user-dropdown-item';
            adminItem.innerHTML = `
        <i class="fas fa-crown" style="color: #ff4757;"></i>
        <span style="color: #ff4757;">لوحة المدير</span>
    `;
            adminItem.onclick = () => {
                showAdminPanel();
                closeUserDropdown();
            };

            const dropdown = document.getElementById('userDropdown');
            dropdown.insertBefore(adminItem, dropdown.firstChild);

            return adminItem;
        }

        function updateHeaderAvatar() {
            const avatarIcon = document.getElementById('headerAvatarIcon');
            const avatarImage = document.getElementById('headerAvatarImage');

            if (currentUser && currentUser.photoURL) {
                avatarImage.src = currentUser.photoURL;
                avatarImage.style.display = 'block';
                avatarIcon.style.display = 'none';
            } else {
                avatarImage.style.display = 'none';
                avatarIcon.style.display = 'block';
            }
        }

        function validateEmail(email) {
            const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return re.test(email);
        }

        function adminDeleteComment(commentId) {
            if (!isAdmin() || !currentPlayingVideo) return;

            if (!confirm('هل أنت متأكد من حذف هذا التعليق كمدير؟')) {
                return;
            }

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح كمدير', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف التعليق:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function showAdminPanel() {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية الوصول إلى لوحة المدير', 'error');
                return;
            }

            let adminPanel = document.getElementById('adminPanel');

            if (!adminPanel) {
                adminPanel = document.createElement('div');
                adminPanel.id = 'adminPanel';
                adminPanel.className = 'admin-panel';
                adminPanel.innerHTML = `
            <div class="admin-panel-content">
                <div class="admin-header">
                    <h2><i class="fas fa-crown"></i> لوحة تحكم المدير</h2>
                    <button class="close-admin-btn" onclick="closeAdminPanel()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="admin-stats">
                    <div class="stat-card">
                        <h3>${videos.length}</h3>
                        <p>إجمالي الفيديوهات</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalUsers()}</h3>
                        <p>عدد المستخدمين</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalComments()}</h3>
                        <p>إجمالي التعليقات</p>
                    </div>
                </div>
                <div class="admin-actions">
                    <button class="btn btn-danger" onclick="showAllVideosForAdmin()">
                        <i class="fas fa-video"></i> إدارة جميع الفيديوهات
                    </button>
                    <button class="btn btn-warning" onclick="showAllUsers()">
                        <i class="fas fa-users"></i> إدارة المستخدمين
                    </button>
                </div>
            </div>
        `;
                document.body.appendChild(adminPanel);
            }

            adminPanel.style.display = 'block';
        }

        function closeAdminPanel() {
            const adminPanel = document.getElementById('adminPanel');
            if (adminPanel) {
                adminPanel.style.display = 'none';
            }
        }

        function showAllVideosForAdmin() {
            closeAdminPanel();

            const adminVideosHTML = `
        <div class="admin-videos-page">
            <div class="page-header">
                <button class="back-btn" onclick="showAdminPanel()">
                    <i class="fas fa-arrow-right"></i>
                </button>
                <h2>إدارة جميع الفيديوهات</h2>
            </div>
            <div class="admin-videos-grid" id="adminVideosGrid">
                
            </div>
        </div>
    `;

            document.getElementById('mainContent').innerHTML = adminVideosHTML;
            loadAdminVideos();
        }

        function loadAdminVideos() {
            const grid = document.getElementById('adminVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            setTimeout(() => {
                grid.innerHTML = '';
                videos.forEach(video => {
                    const adminVideoCard = createAdminVideoCard(video);
                    grid.appendChild(adminVideoCard);
                });
            }, 1000);
        }

        function createAdminVideoCard(video) {
            const card = document.createElement('div');
            card.className = 'admin-video-card';
            card.innerHTML = `
        <div class="admin-video-thumbnail">
            <img src="${video.thumbnail}" alt="${video.title}">
            <div class="admin-video-overlay">
                <button class="btn btn-sm btn-primary" onclick="playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="adminDeleteVideo('${video.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
        <div class="admin-video-info">
            <h4>${video.title}</h4>
            <p>بواسطة: ${video.userName}</p>
            <p>المشاهدات: ${video.views || 0}</p>
            <p>الإعجابات: ${video.likes || 0}</p>
            <small>${formatDate(video.createdAt)}</small>
        </div>
    `;
            return card;
        }

        function adminDeleteVideo(videoId) {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            if (!confirm('هل أنت متأكد من حذف هذا الفيديو كمدير؟')) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح كمدير', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function getTotalUsers() {

            return 'N/A';
        }

        function getTotalComments() {
            let total = 0;
            videos.forEach(video => {

                total += video.commentsCount || 0;
            });
            return total;
        }

        function setupAvatarUpload() {

            document.getElementById('profileAvatarFileInput').addEventListener('change', handleProfileAvatarUpload);

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);
        }

        function handleAvatarUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                showMessage('registerMessage', 'يرجى اختيار ملف صورة فقط', 'error');
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                showMessage('registerMessage', 'حجم الصورة يجب أن يكون أقل من 2MB', 'error');
                return;
            }

            selectedAvatarFile = file;

            const reader = new FileReader();
            reader.onload = function(e) {
                const preview = document.getElementById('avatarPreviewImage');
                const icon = document.querySelector('#avatarPreview i');

                preview.src = e.target.result;
                preview.style.display = 'block';
                if (icon) icon.style.display = 'none';
            };
            reader.readAsDataURL(file);
        }

 async function handleProfileAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showGlobalMessage('يرجى اختيار ملف صورة فقط', 'error');
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showGlobalMessage('حجم الصورة يجب أن يكون أقل من 5MB', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.getElementById('profileAvatarImage');
        const icon = document.querySelector('#profileAvatar i');
        if (preview) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        }
        if (icon) icon.style.display = 'none';
    };
    reader.readAsDataURL(file);

    try {
        showGlobalMessage('جاري رفع الصورة إلى Cloudinary...', 'info');
        const uploadResult = await uploadToCloudinary(file, 'image');
        console.log('📦 استجابة Cloudinary:', uploadResult);

        let finalAvatarUrl = null;
        if (typeof uploadResult === 'string') {
            finalAvatarUrl = uploadResult;
        } else if (uploadResult && typeof uploadResult === 'object') {
            finalAvatarUrl = uploadResult.secure_url 
                || uploadResult.url 
                || uploadResult.imageUrl 
                || uploadResult.downloadURL 
                || uploadResult.link
                || Object.values(uploadResult).find(val => typeof val === 'string' && val.startsWith('http'));
        }

        if (!finalAvatarUrl || typeof finalAvatarUrl !== 'string') {
            throw new Error('لم يتم الحصول على رابط صورة صالح من Cloudinary');
        }

        await currentUser.updateProfile({
            photoURL: finalAvatarUrl
        });
        await database.ref('users/' + currentUser.uid).update({
            avatar: finalAvatarUrl,
            updatedAt: new Date().toISOString()
        });

        if (typeof updateAvatarInUI === 'function') {
            updateAvatarInUI(finalAvatarUrl);
        }
        if (typeof updateHeaderAvatar === 'function') {
            updateHeaderAvatar();
        }

        showGlobalMessage('تم تحديث الصورة الشخصية بنجاح', 'success');
    } catch (error) {
        console.error('❌ خطأ في رفع الصورة:', error);
        showGlobalMessage('حدث خطأ في رفع الصورة، حاول مرة أخرى', 'error');
    }
}



       async function uploadToCloudinary(file, resourceType = 'video', onProgress = null) {
    if (!file) throw new Error('لم يتم اختيار ملف');
    if (resourceType === 'video' && !file.type.startsWith('video/')) {
        throw new Error('الملف المختار ليس فيديو');
    }

    const endpoint = resourceType === 'video' ? CLOUDINARY_VIDEO_URL : CLOUDINARY_IMAGE_URL;
    const preset = resourceType === 'video' ? CLOUDINARY_VIDEO_PRESET : CLOUDINARY_IMAGE_PRESET;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', preset);

    // استخدم XHR لدعم onProgress
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', endpoint, true);

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && typeof onProgress === 'function') {
                onProgress(((event.loaded / event.total) * 100).toFixed(1));
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (!data.secure_url) {
                        reject(new Error('لم يتم استلام رابط من Cloudinary'));
                        return;
                    }
                    const thumbnail = resourceType === 'video'
                        ? data.secure_url
                            .replace('/video/upload/', '/video/upload/so_2,w_640,h_360,c_fill/')
                            .replace(/\.(mp4|webm|mov|avi|mkv)$/i, '.jpg')
                        : data.secure_url;

                    resolve({
                        secureUrl: data.secure_url,
                        publicId: data.public_id,
                        duration: data.duration || 0,
                        thumbnail
                    });
                } catch (e) {
                    reject(new Error('تعذر تحليل استجابة Cloudinary'));
                }
            } else {
                let msg = `فشل الرفع إلى Cloudinary (${xhr.status})`;
                try {
                    const err = JSON.parse(xhr.responseText);
                    if (err?.error?.message) msg = err.error.message;
                } catch (_) {}
                reject(new Error(msg));
            }
        };

        xhr.onerror = () => reject(new Error('انقطع الاتصال أثناء رفع الفيديو'));
        xhr.send(formData);
    });
}
        function loadLocalAvatar() {
            if (!currentUser) return;

            const savedAvatar = localStorage.getItem(`user_avatar_${currentUser.uid}`);
            if (savedAvatar) {
                const profileAvatar = document.getElementById('profileAvatarImage');
                const headerAvatar = document.getElementById('headerAvatarImage');
                const profileAvatarIcon = document.querySelector('#profileAvatar i');
                const headerIcon = document.getElementById('headerAvatarIcon');

                if (profileAvatar) {
                    profileAvatar.src = savedAvatar;
                    profileAvatar.style.display = 'block';
                    if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
                }
                if (headerAvatar) {
                    headerAvatar.src = savedAvatar;
                    headerAvatar.style.display = 'block';
                    if (headerIcon) headerIcon.style.display = 'none';
                }
            }
        }

       async function fetchVideoInfo() {
    const url = document.getElementById('videoUrl').value.trim();
    const fetchBtn = document.getElementById('fetchInfoBtn');
    const originalText = fetchBtn.innerHTML;

    if (!url) {
        showMessage('addVideoMessage', 'يرجى إدخال رابط YouTube أولاً', 'error');
        return;
    }

    // استخراج معرف الفيديو من رابط YouTube
    let videoId = null;
    if (url.includes('youtube.com/watch?v=')) {
        videoId = url.split('v=')[1]?.split('&')[0];
    } else if (url.includes('youtu.be/')) {
        videoId = url.split('youtu.be/')[1]?.split('?')[0];
    }

    if (!videoId) {
        showMessage('addVideoMessage', 'رابط YouTube غير صالح', 'error');
        return;
    }

    try {
        // عرض حالة التحميل
        fetchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الجلب...';
        fetchBtn.disabled = true;

        // استخدام YouTube oEmbed API للحصول على المعلومات الأساسية
        const oEmbedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        
        const response = await fetch(oEmbedUrl);
        
        if (!response.ok) {
            throw new Error('لم يتم العثور على الفيديو');
        }

        const data = await response.json();
        
        // تعبئة الحقول بالمعلومات المستخرجة
        document.getElementById('videoTitle').value = data.title || '';
 document.getElementById('videoDescription').value = data.author_name ? `بواسطة: ${data.author_name}` : '';
        
        showMessage('addVideoMessage', 'تم جلب معلومات الفيديو بنجاح!', 'success');
        
    } catch (error) {
        console.error('❌ خطأ في جلب معلومات الفيديو:', error);
        
        // محاولة بديلة باستخدام iframe
        try {
            await fetchVideoInfoAlternative(videoId);
        } catch (altError) {
            showMessage('addVideoMessage', 'تعذر جلب معلومات الفيديو تلقائياً. يرجى ملء البيانات يدوياً.', 'error');
        }
    } finally {
        // إعادة تعيين حالة الزر
        fetchBtn.innerHTML = originalText;
        fetchBtn.disabled = false;
    }
}

        
        function isValidYouTubeUrl(url) {
            const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
            return youtubeRegex.test(url);
        }

        document.getElementById('videoUrl').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                fetchVideoInfo();
            }
        });
window.addEventListener('load', () => {
    setTimeout(() => {
        const searchInput = document.querySelector('.search-box input');
        if (searchInput && searchInput.value.includes('@')) {
            searchInput.value = '';
        }
    }, 150);
});

        function searchVideos() {
            const searchInput = document.querySelector('.search-box input');
            const searchTerm = searchInput.value.trim();

            if (!searchTerm) {
                showSearchMessage('يرجى إدخال كلمة للبحث', 'info');
                return;
            }

            performSearch(searchTerm);
        }

        function performSearch(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const searchBtn = document.querySelector('.search-btn');

            searchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            searchBtn.disabled = true;

            videoGrid.style.opacity = '0.5';
            videoGrid.style.transform = 'scale(0.98)';

            setTimeout(() => {
                const filteredVideos = filterVideosBySearch(searchTerm);
                displaySearchResults(filteredVideos, searchTerm);

                searchBtn.innerHTML = '<i class="fas fa-search"></i>';
                searchBtn.disabled = false;

                videoGrid.style.opacity = '1';
                videoGrid.style.transform = 'scale(1)';
            }, 800);
        }

        function filterVideosBySearch(searchTerm) {
            if (!searchTerm) return videos;

            const searchLower = searchTerm.toLowerCase();

            return videos.filter(video => {
                const title = video.title ? video.title.toLowerCase() : '';
                const description = video.description ? video.description.toLowerCase() : '';
                const channel = video.userName ? video.userName.toLowerCase() : '';
                const category = getCategoryName(video.category)?.toLowerCase() || '';

                return title.includes(searchLower) ||
                    description.includes(searchLower) ||
                    channel.includes(searchLower) ||
                    category.includes(searchLower);
            });
        }

        function displaySearchResults(filteredVideos, searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            if (categoriesBar) {
                categoriesBar.style.opacity = '0.3';
                categoriesBar.style.pointerEvents = 'none';
            }

            videoGrid.innerHTML = '';

            if (filteredVideos.length === 0) {
                showNoResultsMessage(searchTerm);
                return;
            }

            showSearchMessage(`تم العثور على ${filteredVideos.length} فيديو لكلمة "${searchTerm}"`, 'success');

            filteredVideos.forEach((video, index) => {
                const videoCard = createVideoCard(video);

                videoCard.style.animationDelay = `${index * 0.1}s`;
                videoCard.classList.add('search-result-item');

                videoGrid.appendChild(videoCard);
            });

            addShowAllButton();
        }

        function showNoResultsMessage(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');

            videoGrid.innerHTML = `
        <div class="empty-state search-empty-state">
            <i class="fas fa-search"></i>
            <h3>لا توجد نتائج للبحث</h3>
            <p>لم نتمكن من العثور على أي فيديو لكلمة "<strong>${searchTerm}</strong>"</p>
            <div class="search-suggestions">
                <p>جرب ما يلي:</p>
                <ul>
                    <li>التأكد من كتابة الكلمة بشكل صحيح</li>
                    <li>استخدام كلمات بحثية أخرى</li>
                    <li>البحث بكلمة أقل تحديداً</li>
                </ul>
            </div>
            <button class="btn btn-primary" onclick="clearSearch()">
                <i class="fas fa-times"></i> مسح البحث
            </button>
        </div>
    `;
        }

        function clearSearch() {
            const searchInput = document.querySelector('.search-box input');
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            searchInput.value = '';

            if (categoriesBar) {
                categoriesBar.style.opacity = '1';
                categoriesBar.style.pointerEvents = 'auto';
            }

            hideSearchMessage();

            loadVideos();
        }

        function showSearchMessage(text, type) {
            let messageDiv = document.getElementById('searchMessage');

            if (!messageDiv) {
                messageDiv = document.createElement('div');
                messageDiv.id = 'searchMessage';
                messageDiv.className = `search-message ${type}`;

                const mainContent = document.querySelector('.main-content');
                mainContent.insertBefore(messageDiv, mainContent.firstChild);
            }

            messageDiv.innerHTML = `
        <span>${text}</span>
        <button class="close-search-message" onclick="hideSearchMessage()">
            <i class="fas fa-times"></i>
        </button>
    `;

            messageDiv.classList.add('show');
        }

        function hideSearchMessage() {
            const messageDiv = document.getElementById('searchMessage');
            if (messageDiv) {
                messageDiv.classList.remove('show');
                setTimeout(() => {
                    if (messageDiv.parentNode) {
                        messageDiv.parentNode.removeChild(messageDiv);
                    }
                }, 300);
            }
        }

        function addShowAllButton() {
            const existingButton = document.querySelector('.show-all-btn');
            if (existingButton) {
                existingButton.remove();
            }

            const showAllBtn = document.createElement('button');
            showAllBtn.className = 'btn btn-secondary show-all-btn';
            showAllBtn.innerHTML = '<i class="fas fa-eye"></i> إظهار كل الفيديوهات';
            showAllBtn.onclick = clearSearch;

            const videoGrid = document.getElementById('videoGrid');
            videoGrid.parentNode.insertBefore(showAllBtn, videoGrid.nextSibling);
        }

        function getCategoryName(categoryId) {
            const category = categories.find(cat => cat.id === categoryId);
            return category ? category.name : '';
        }

        function setupSearchAutoComplete() {
            const searchInput = document.querySelector('.search-box input');
            let timeoutId;

            searchInput.addEventListener('input', function(e) {
                clearTimeout(timeoutId);

                const searchTerm = e.target.value.trim();

                if (searchTerm.length < 2) {
                    hideSearchSuggestions();
                    return;
                }

                timeoutId = setTimeout(() => {
                    showSearchSuggestions(searchTerm);
                }, 500);
            });

            searchInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    searchVideos();
                }
            });

            searchInput.addEventListener('blur', function() {
                setTimeout(hideSearchSuggestions, 200);
            });
        }

        function showSearchSuggestions(searchTerm) {
            const suggestions = getSearchSuggestions(searchTerm);

            if (suggestions.length === 0) {
                hideSearchSuggestions();
                return;
            }

            let suggestionsDiv = document.getElementById('searchSuggestions');

            if (!suggestionsDiv) {
                suggestionsDiv = document.createElement('div');
                suggestionsDiv.id = 'searchSuggestions';
                suggestionsDiv.className = 'search-suggestions-dropdown';

                const searchContainer = document.querySelector('.search-container');
                searchContainer.appendChild(suggestionsDiv);
            }

            suggestionsDiv.innerHTML = suggestions.map(suggestion => `
        <div class="suggestion-item" onclick="selectSuggestion('${suggestion}')">
            <i class="fas fa-search"></i>
            <span>${suggestion}</span>
        </div>
    `).join('');

            suggestionsDiv.classList.add('show');
        }

        function hideSearchSuggestions() {
            const suggestionsDiv = document.getElementById('searchSuggestions');
            if (suggestionsDiv) {
                suggestionsDiv.classList.remove('show');
            }
        }

        function getSearchSuggestions(searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const suggestions = new Set();

            videos.forEach(video => {
                if (video.title && video.title.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.title);
                }
            });

            videos.forEach(video => {
                if (video.userName && video.userName.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.userName);
                }
            });

            categories.forEach(category => {
                if (category.name.toLowerCase().includes(searchLower)) {
                    suggestions.add(category.name);
                }
            });

            return Array.from(suggestions).slice(0, 5); // الحد الأقصى 5 اقتراحات
        }

        function selectSuggestion(suggestion) {
            const searchInput = document.querySelector('.search-box input');
            searchInput.value = suggestion;
            hideSearchSuggestions();
            searchVideos();
        }

        function searchInCurrentCategory(searchTerm) {
            const activeCategory = document.querySelector('.category-btn.active');
            let categoryId = 'all';

            if (activeCategory && activeCategory.getAttribute('data-category-id')) {
                categoryId = activeCategory.getAttribute('data-category-id');
            }

            let filteredVideos = filterVideosBySearch(searchTerm);

            if (categoryId !== 'all') {
                filteredVideos = filteredVideos.filter(video => video.category === categoryId);
            }

            return filteredVideos;
        }

        function initializeSearch() {
            setupSearchAutoComplete();

            const searchBtn = document.querySelector('.search-btn');
            searchBtn.addEventListener('click', searchVideos);
        }

        document.addEventListener('DOMContentLoaded', function() {
            initializeSearch();
        });

        function isAdmin() {
            return currentUser && currentUser.uid === 'YOUR_ADMIN_UID'; // استبدل بمعرف المدير الفعلي
        }

     
       

        function getElementSafe(selector, context = document) {
            const element = context.querySelector(selector);
            if (!element) {
                console.warn(`⚠️ العنصر غير موجود: ${selector}`);
                return null;
            }
            return element;
        }

        function safeVideoLoading() {
            const videoGrid = getElementSafe('#videoGrid');
            if (!videoGrid) return;

            const loadingElement = document.createElement('div');
            loadingElement.textContent = 'جاري التحميل...';

            safeAppendChild(videoGrid, loadingElement);
        }
        async function checkUserRoles() {
            if (!currentUser) return [];

            try {
                const snapshot = await database.ref('userRoles/' + currentUser.uid).once('value');
                return snapshot.val() || [];
            } catch (error) {
                console.error('❌ خطأ في تحميل الأدوار:', error);
                return [];
            }
        }

        function isAdmin(userRoles = []) {
            return userRoles.includes('admin') || currentUser?.uid === '8kAqTJCIQ6aloY0NmumLk12vxNg1';
        }

        function canDeleteVideo(video, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === video.userId || isAdmin(userRoles);
        }

        function canDeleteComment(comment, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === comment.userId || isAdmin(userRoles);
        }
async function toggleLike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول للإعجاب', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const userLikedRef = database.ref('users/' + currentUser.uid + '/likedVideos');

    const isLiked = userLikedVideos.includes(videoId);
    const likeBtn = document.getElementById('likeBtn');
    const likeCountEl = document.getElementById('likeCount');

    if (isLiked) {
        // إلغاء الإعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = Math.max(0, (v.likes || 0) - 1);
            return v;
        });
        await userLikedRef.transaction(list => {
            if (Array.isArray(list)) {
                const i = list.indexOf(videoId);
                if (i > -1) list.splice(i, 1);
            }
            return list || [];
        });
        const i = userLikedVideos.indexOf(videoId);
        if (i > -1) userLikedVideos.splice(i, 1);
        likeBtn.classList.remove('active');
        likeBtn.querySelector('i').className = 'far fa-thumbs-up';
    } else {
        // إعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = (v.likes || 0) + 1;
            return v;
        });
        await userLikedRef.transaction(list => {
            if (!Array.isArray(list)) list = [];
            if (!list.includes(videoId)) list.push(videoId);
            return list;
        });
        if (!userLikedVideos.includes(videoId)) userLikedVideos.push(videoId);
        likeBtn.classList.add('active');
        likeBtn.querySelector('i').className = 'fas fa-thumbs-up';

        // إشعار لصاحب الفيديو
        if (currentPlayingVideo.userId && currentPlayingVideo.userId !== currentUser.uid) {
            sendNotification(currentPlayingVideo.userId, 'like',
                `${currentUser.displayName} أعجب بفيديو "${currentPlayingVideo.title}"`,
                videoId);
        }
    }

    // تحديث العداد محلياً
    const fresh = videos.find(v => v.id === videoId);
    if (fresh) {
        const currentLikes = (fresh.likes || 0);
        likeCountEl.textContent = currentLikes;
        // بما أن transaction عدّلها، نحدّث مرة أخرى من قاعدة البيانات
        const snap = await videoRef.once('value');
        const newLikes = snap.val()?.likes || 0;
        likeCountEl.textContent = newLikes;
        fresh.likes = newLikes;
        if (currentPlayingVideo.id === videoId) currentPlayingVideo.likes = newLikes;
    }
}

async function toggleDislike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const dislikeBtn = document.getElementById('dislikeBtn');
    const dislikeCountEl = document.getElementById('dislikeCount');

    const snap = await videoRef.once('value');
    const video = snap.val() || {};
    const dislikesBy = video.dislikesBy || {};
    const alreadyDisliked = !!dislikesBy[currentUser.uid];

    await videoRef.transaction(v => {
        if (!v) return v;
        v.dislikesBy = v.dislikesBy || {};
        if (alreadyDisliked) {
            delete v.dislikesBy[currentUser.uid];
            v.dislikes = Math.max(0, (v.dislikes || 0) - 1);
        } else {
            v.dislikesBy[currentUser.uid] = true;
            v.dislikes = (v.dislikes || 0) + 1;
        }
        return v;
    });

    const newSnap = await videoRef.once('value');
    const newDislikes = newSnap.val()?.dislikes || 0;
    dislikeCountEl.textContent = newDislikes;
    dislikeBtn.classList.toggle('active', !alreadyDisliked);
    dislikeBtn.querySelector('i').className = alreadyDisliked ? 'far fa-thumbs-down' : 'fas fa-thumbs-down';
}

// 2. للهاتف والتابلت (تشغيل البطاقة الظاهرة في منتصف الشاشة أثناء التمرير)
let mobileScrollTimer = null;
function handleMobileScrollPreview() {
    if (!window.matchMedia('(hover: none)').matches) return;

    clearTimeout(mobileScrollTimer);
    mobileScrollTimer = setTimeout(() => {
        const cards = document.querySelectorAll('.video-card, .suggested-video');
        if (!cards.length) return;

        const screenCenter = window.innerHeight / 2;
        let closestCard = null;
        let minDistance = Infinity;

        cards.forEach(card => {
            const rect = card.getBoundingClientRect();
            // التأكد أن البطاقة مرئية داخل الشاشة
            if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
                const cardCenter = rect.top + rect.height / 2;
                const distance = Math.abs(screenCenter - cardCenter);
                if (distance < minDistance) {
                    minDistance = distance;
                    closestCard = card;
                }
            }
        });

        if (closestCard) {
            startCardPreview(closestCard, 150);
        }
    }, 250); // ينتظر توقف التمرير لربع ثانية ثم يشغّل الفيديو الأوسط
}

window.addEventListener('scroll', handleMobileScrollPreview, { passive: true });
window.addEventListener('load', handleMobileScrollPreview);

// ========== دوال الترند ==========
 function showTrending() {
    closeSidebar();
    showPage('trending-page');
    loadTrendingVideos('views');
}

function showSubscriptions() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض الاشتراكات', 'error');
        return;
    }

    closeSidebar();
    showPage('subscriptions-page');
    loadSubscriptionsContent();
}



function loadTrendingVideos(filterType = 'views') {
    const trendingVideoGrid = document.getElementById('trendingVideoGrid');
    if (!trendingVideoGrid) return;
    
    trendingVideoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';
    
    // تحديث أزرار التصفية
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-filter') === filterType) {
            btn.classList.add('active');
        }
    });
    
    // نسخ مصفوفة الفيديوهات
    let trendingVideos = [...videos];
    
    // ترتيب حسب التصفية
    switch(filterType) {
        case 'views':
            trendingVideos.sort((a, b) => (b.views || 0) - (a.views || 0));
            break;
        case 'likes':
            trendingVideos.sort((a, b) => (b.likes || 0) - (a.likes || 0));
            break;
        case 'comments':
            trendingVideos.sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0));
            break;
    }
    
    // عرض النتائج
    setTimeout(() => {
        trendingVideoGrid.innerHTML = '';
        
        if (trendingVideos.length === 0) {
            trendingVideoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-fire" style="color: #ccc; font-size: 48px; margin-bottom: 20px;"></i>
                    <h3>لا توجد فيديوهات شائعة</h3>
                    <p>لا توجد فيديوهات متاحة للعرض حالياً</p>
                </div>
            `;
            return;
        }
        
        trendingVideos.slice(0, 20).forEach((video, index) => {
            const videoCard = createTrendingVideoCard(video, filterType, index + 1);
            trendingVideoGrid.appendChild(videoCard);
        });
    }, 800);
}

function createTrendingVideoCard(video, filterType, rank) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card trending-card';
    videoCard.setAttribute('data-video-id', video.id);
    
    let filterValue, filterIcon;
    switch(filterType) {
        case 'views':
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
            break;
        case 'likes':
            filterValue = formatViews(video.likes || 0);
            filterIcon = 'thumbs-up';
            break;
        case 'comments':
            filterValue = formatViews(video.commentsCount || 0);
            filterIcon = 'comments';
            break;
        default:
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
    }

    // تحديد صورة صاحب القناة لكل مستخدم على حدة
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' ? currentUser : null);
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    const defaultThumb = 'https://placehold.co';
    
    videoCard.innerHTML = `
        <div class="trending-badge">#${rank}</div>
        <div class="video-thumbnail">
            <img src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}"
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
                <div class="suggested-duration">${video.duration || '--:--'}</div>

        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span><i class="fas fa-${filterIcon}"></i> ${filterValue}</span>
                    <span>•</span>
                    <span>${formatViews(video.views || 0)} 👁</span>
                </div>
            </div>
        </div>
    `;
    
    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });
    
    return videoCard;
}

function formatViews(num) {
    const views = parseInt(num) || 0;
    if (views >= 1000000) {
        return (views / 1000000).toFixed(1).replace('.0', '') + 'M'; // أو 'م' للعربية
    } else if (views >= 1000) {
        return (views / 1000).toFixed(1).replace('.0', '') + 'K'; // أو 'ك' للعربية
    }
    return views.toString();
}

function formatDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return ''; // حماية إضافية في حال كان التاريخ تالفاً

    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    
    if (diffDay > 7) {
        return date.toLocaleDateString('en-US');
    } else if (diffDay > 0) {
        return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    } else if (diffHour > 0) {
        return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`;
    } else if (diffMin > 0) {
        return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`;
    } else {
        return 'Just now';
    }
}  



function filterTrending(filterType) {
    loadTrendingVideos(filterType);
}

function filterTrendingByTime(timeRange) {
    const timeText = getTimeRangeText(timeRange);
    showGlobalMessage(`تم تطبيق التصفية للفترة: ${timeText}`, 'info');
    loadTrendingVideos('views');
}

function getTimeRangeText(timeRange) {
    const ranges = {
        'alltime': 'كل الوقت',
        'today': 'اليوم',
        'week': 'هذا الأسبوع',
        'month': 'هذا الشهر'
    };
    
    return ranges[timeRange] || timeRange;
}


async function loadSubscriptionsContent() {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser || !activeUser.uid) return;

    const channelsContainer = document.getElementById('subscriptionsChannels');
    const countEl = document.getElementById('subscriptionsCount');
    const videosCountEl = document.getElementById('subscriptionsVideos');

    if (!channelsContainer) return;

    // التحقق من روابط الصور
    const validAvatar = (...values) => {
        for (const value of values) {
            if (
                typeof value === 'string' &&
                value.trim() !== '' &&
                value.trim() !== 'null' &&
                value.trim() !== 'undefined'
            ) {
                return value.trim();
            }
        }
        return '';
    };

    // عرض صورة القناة
    const setAvatar = (element, imageUrl, fallback) => {
        if (!element) return;

        element.replaceChildren();
        element.style.backgroundImage = 'none';

        if (!imageUrl) {
            element.textContent = fallback;
            return;
        }

        const img = document.createElement('img');

        img.src = imageUrl;
        img.alt = 'صورة القناة';

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: '50%',
            display: 'block'
        });

        img.onerror = () => {
            img.remove();
            element.textContent = fallback;
        };

        element.appendChild(img);
    };

    // حالة التحميل
    channelsContainer.innerHTML = `
        <div class="loading" style="text-align:center;padding:40px;">
            <div class="spinner"></div>
            <p style="margin-top:12px;color:var(--text-secondary,#aaa);">
                جاري تحميل القنوات...
            </p>
        </div>
    `;

    try {

        // 1. جلب الاشتراكات الخاصة بالمستخدم الحالي
        const snapshot = await database
            .ref(`users/${activeUser.uid}/subscriptions`)
            .once('value');

        const rawSubs = snapshot.val();
        let channelList = [];

        // دعم المصفوفة والكائن
        if (Array.isArray(rawSubs)) {

            channelList = rawSubs
                .filter(item => item !== null && item !== undefined)
                .map(item => {

                    if (typeof item === 'object') {
                        return {
                            ...item,
                            id: item.id || item.channelId
                        };
                    }

                    return { id: String(item) };
                });

        } else if (rawSubs && typeof rawSubs === 'object') {

            channelList = Object.entries(rawSubs)
                .filter(([key, value]) =>
                    value !== false &&
                    value !== null &&
                    value !== undefined
                )
                .map(([key, value]) => {

                    if (typeof value === 'object') {
                        return {
                            ...value,
                            id: value.id || value.channelId || key
                        };
                    }

                    return { id: key };
                });
        }

        // إزالة المعرفات الفارغة والمكررة
        const uniqueChannels = new Map();

        channelList.forEach(sub => {
            if (sub.id === null || sub.id === undefined) return;

            const id = String(sub.id).trim();

            if (id) {
                uniqueChannels.set(id, {
                    ...sub,
                    id
                });
            }
        });

        channelList = [...uniqueChannels.values()];

        if (countEl) {
            countEl.textContent = channelList.length;
        }

        // لا توجد اشتراكات
        if (channelList.length === 0) {

            if (videosCountEl) {
                videosCountEl.textContent = '0';
            }

            channelsContainer.innerHTML = `
                <div class="empty-state"
                     style="text-align:center;padding:50px 20px;">

                    <i class="fas fa-users"
                       style="font-size:48px;margin-bottom:16px;opacity:.3;color:#ff6b6b;">
                    </i>

                    <h3 style="margin-bottom:8px;">
                        لا توجد اشتراكات حالياً
                    </h3>

                    <p style="color:var(--text-secondary,#aaa);margin-bottom:20px;">
                        اشترك في القنوات لتظهر هنا وتتابع أحدث فيديوهاتها
                    </p>

                    <button class="filter-btn active"
                            onclick="showPage('home-page')">
                        <i class="fas fa-video"></i>
                        استكشاف الفيديوهات
                    </button>
                </div>
            `;

            return;
        }

        // 2. الحصول على قائمة الفيديوهات
        const videoList =
            typeof videos !== 'undefined' && Array.isArray(videos)
                ? videos
                : [];

        const channelIds = channelList.map(c => String(c.id));

        const totalSubVideos = videoList.filter(video =>
            channelIds.includes(String(video.userId))
        ).length;

        if (videosCountEl) {
            videosCountEl.textContent = totalSubVideos;
        }

        // 3. جلب الملفات العامة لجميع القنوات
        console.log('🚀 جاري تحميل ملفات القنوات العامة...');

        const profileResults = await Promise.all(
            channelList.map(async sub => {

                const channelId = String(sub.id);

                try {
                    const profileSnapshot = await database
                        .ref(`publicProfiles/${channelId}`)
                        .once('value');

                    return {
                        id: channelId,
                        profile: profileSnapshot.val() || {}
                    };

                } catch (error) {

                    console.warn(
                        'تعذر تحميل الملف العام للقناة:',
                        channelId,
                        error
                    );

                    return {
                        id: channelId,
                        profile: {}
                    };
                }
            })
        );

        const publicProfiles = new Map(
            profileResults.map(item => [
                item.id,
                item.profile
            ])
        );

        console.log(
            '✅ تم تحميل الملفات العامة:',
            profileResults.length
        );

        // 4. تنظيف القائمة القديمة
        channelsContainer.innerHTML = '';

        // صورة الحساب الحالي من الهيدر
        const headerImg = document.getElementById('headerAvatarImage');

        const headerAvatar =
            headerImg &&
            headerImg.src &&
            headerImg.src !== window.location.href &&
            headerImg.style.display !== 'none'
                ? headerImg.src
                : '';

        // 5. إنشاء بطاقات القنوات
        channelList.forEach(sub => {

            const channelId = String(sub.id);

            const isMyChannel =
                channelId === String(activeUser.uid);

            // بيانات الملف العام
            const publicProfile =
                publicProfiles.get(channelId) || {};

            // جميع فيديوهات هذه القناة
            const channelVideos = videoList.filter(video =>
                String(video.userId) === channelId
            );

            // البحث عن بيانات اسم القناة
            const sampleVideo =
                channelVideos.find(video => video.userName) ||
                channelVideos[0] ||
                null;

            // البحث عن فيديو يحتوي على صورة القناة
            const videoWithAvatar = channelVideos.find(video =>
                validAvatar(
                    video.userAvatar,
                    video.channelAvatar,
                    video.avatar,
                    video.photoURL,
                    video.photoUrl,
                    video.profileImage
                )
            );

            const channelVideosCount = channelVideos.length;

            // اسم القناة
            const channelName = validAvatar(
                publicProfile.displayName,
                publicProfile.name,
                sub.name,
                sub.channelName,
                sampleVideo?.userName,
                isMyChannel
                    ? activeUser.displayName
                    : ''
            ) || 'قناة مشترك بها';

            // صورة الحساب الحالي
            const ownAvatar = isMyChannel
                ? validAvatar(
                    activeUser.photoURL,
                    activeUser.photoUrl,
                    activeUser.avatar,
                    activeUser.userAvatar,
                    activeUser.profileImage,
                    headerAvatar
                )
                : '';

            // صورة القناة من المصادر المختلفة
            const avatarUrl = validAvatar(

                // المصدر الأساسي: الملف العام في Firebase
                publicProfile.avatar,
                publicProfile.photoURL,
                publicProfile.photoUrl,
                publicProfile.userAvatar,
                publicProfile.channelAvatar,

                // بيانات الاشتراك
                sub.avatar,
                sub.photoURL,
                sub.photoUrl,
                sub.userAvatar,
                sub.channelAvatar,
                sub.profileImage,
                sub.avatarUrl,

                // بيانات فيديوهات القناة
                videoWithAvatar?.userAvatar,
                videoWithAvatar?.channelAvatar,
                videoWithAvatar?.avatar,
                videoWithAvatar?.photoURL,
                videoWithAvatar?.photoUrl,
                videoWithAvatar?.profileImage,

                // صورة حسابك إذا كانت القناة قناتك
                ownAvatar
            );

            const fallbackLetter =
                channelName.charAt(0).toUpperCase() || 'ا';

            // إنشاء البطاقة
            const channelElement = document.createElement('div');

            channelElement.className = 'channel-item';

            channelElement.onclick = () => {
                showGlobalMessage(
                    `عرض قناة: ${channelName}`,
                    'info'
                );
            };

            // عنصر صورة القناة
            const avatarElement = document.createElement('div');

            avatarElement.className = 'channel-avatar-circle';
            avatarElement.dataset.userId = channelId;

            setAvatar(
                avatarElement,
                avatarUrl,
                fallbackLetter
            );

            // معلومات القناة
            const infoElement = document.createElement('div');

            infoElement.className = 'channel-info-text';

            const nameElement = document.createElement('h4');
            nameElement.textContent = channelName;

            const countElement = document.createElement('p');
            countElement.textContent =
                `${channelVideosCount} فيديو`;

            infoElement.appendChild(nameElement);
            infoElement.appendChild(countElement);

            // زر إلغاء الاشتراك
            const unsubscribeBtn = document.createElement('button');

            unsubscribeBtn.className = 'unsubscribe-btn';

            unsubscribeBtn.innerHTML = `
                <i class="fas fa-user-minus"></i>
                إلغاء الاشتراك
            `;

            unsubscribeBtn.onclick = event => {
                event.stopPropagation();
                toggleSubscribe(channelId);
            };

            // تجميع البطاقة
            channelElement.appendChild(avatarElement);
            channelElement.appendChild(infoElement);
            channelElement.appendChild(unsubscribeBtn);

            channelsContainer.appendChild(channelElement);

            // مزامنة صور القناة الأخرى الموجودة في الصفحة
            if (avatarUrl) {

                document.querySelectorAll(
                    '.channel-avatar-circle[data-user-id]'
                ).forEach(element => {

                    if (
                        String(element.dataset.userId) === channelId &&
                        element !== avatarElement
                    ) {
                        setAvatar(
                            element,
                            avatarUrl,
                            fallbackLetter
                        );
                    }
                });
            }

            // سجل تشخيصي لكل قناة
            console.log(
                `📺 ${channelName}`,
                {
                    channelId,
                    avatar: avatarUrl || 'لا توجد صورة',
                    source: publicProfile.avatar
                        ? 'publicProfiles'
                        : avatarUrl
                            ? 'مصدر احتياطي'
                            : 'بدون صورة',
                    videos: channelVideosCount
                }
            );
        });

        console.log('✅ اكتمل تحميل الاشتراكات وصور القنوات');

    } catch (error) {

        console.error(
            '❌ خطأ في تحميل الاشتراكات:',
            error
        );

        channelsContainer.innerHTML = `
            <div class="empty-state"
                 style="text-align:center;padding:40px;">

                <i class="fas fa-exclamation-triangle"
                   style="font-size:42px;margin-bottom:12px;color:#ff6b6b;">
                </i>

                <h3>تعذر تحميل الاشتراكات</h3>

                <p style="color:var(--text-secondary,#aaa);">
                    تحقق من الاتصال وقواعد صلاحيات Firebase
                </p>
            </div>
        `;
    }
}


function toggleSubscribe(channelId) {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    if (!confirm('هل تريد إلغاء الاشتراك من هذه القناة؟')) return;

    const subsRef = database.ref(`users/${activeUser.uid}/subscriptions`);
    subsRef.once('value').then(snapshot => {
        const rawSubs = snapshot.val();

        if (Array.isArray(rawSubs)) {
            const updatedList = rawSubs.filter(item => {
                const id = typeof item === 'object' ? item.id : String(item);
                return id !== String(channelId);
            });
            return subsRef.set(updatedList);
        } else {
            return subsRef.child(channelId).remove();
        }
    }).then(() => {
        showGlobalMessage('تم إلغاء الاشتراك بنجاح', 'success');
        if (typeof userSubscriptions !== 'undefined' && Array.isArray(userSubscriptions)) {
            const idx = userSubscriptions.indexOf(channelId);
            if (idx > -1) userSubscriptions.splice(idx, 1);
        }
        loadSubscriptionsContent();
    }).catch(error => {
        console.error('خطأ في إلغاء الاشتراك:', error);
        showGlobalMessage('حدث خطأ أثناء إلغاء الاشتراك', 'error');
    });
}

 function showLibrary() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض المكتبة', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    
    // 1. إظهار صفحة المكتبة أولاً
    showPage('Maktaba-page');
    
    // 2. تحديث أرقام الإحصائيات
    loadLibraryStats();

    // 3. استدعاء دالتك لرسم المخطط البياني بعد ظهور الصفحة
    setTimeout(() => {
        if (typeof createViewsChart === 'function') {
            createViewsChart();
        }
    }, 100);
}


function loadLibraryStats() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    // 1. تصفية فيديوهات المستخدم الحالي فقط
    const myVideos = (typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];

    // 2. حساب المجاميع
    const totalVideos = myVideos.length;
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);
    const totalLikes = myVideos.reduce((sum, v) => sum + (Number(v.likes) || 0), 0);
    const totalComments = myVideos.reduce((sum, v) => sum + (Number(v.commentsCount) || 0), 0);

    // حساب متوسط المشاهدات والوقت التقديري (بافتراض متوسط 3 دقائق لكل 👁)
    const avgPerVideo = totalVideos > 0 ? Math.round(totalViews / totalVideos) : 0;
    const watchMinutes = totalViews * 3;
    // حساب الأرباح التقديرية (مثلاً 1.50$ لكل 1000 👁)
    const earnings = ((totalViews / 1000) * 1.5).toFixed(2);

    // 3. تحديث الأرقام في الواجهة
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setVal('totalViews', totalViews.toLocaleString());
    setVal('totalLikes', totalLikes.toLocaleString());
    setVal('totalComments', totalComments.toLocaleString());
    setVal('totalVideos', totalVideos.toLocaleString());
    setVal('watchMinutes', watchMinutes.toLocaleString());
    setVal('avgPerVideo', avgPerVideo.toLocaleString());
    setVal('currentEarnings', `$${earnings}`);

    // 4. رسم المخطط البياني لآخر 7 أيام (إذا كانت مكتبة Chart.js محملة في الصفحة)
    renderLibraryChart(totalViews);
}

let libraryChartInstance = null;
function renderLibraryChart(totalViews) {
    const canvas = document.getElementById('viewsChart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (libraryChartInstance) {
        libraryChartInstance.destroy();
    }

    const days = ['قبل 6 أيام', 'قبل 5 أيام', 'قبل 4 أيام', 'قبل 3 أيام', 'قبل يومين', 'أمس', 'اليوم'];
    const base = Math.max(1, Math.floor(totalViews / 7));
    const dataPoints = [
        Math.round(base * 0.6),
        Math.round(base * 0.8),
        Math.round(base * 0.7),
        Math.round(base * 1.1),
        Math.round(base * 0.9),
        Math.round(base * 1.3),
        Math.max(0, totalViews - Math.round(base * 5.4))
    ];

    libraryChartInstance = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels: days,
            datasets: [{
                label: 'المشاهدات',
                data: dataPoints,
                borderColor: '#ff6b6b',
                backgroundColor: 'rgba(255, 107, 107, 0.15)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#ff6b6b'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' } },
                x: { grid: { display: false } }
            }
        }
    });
}


let viewsChartInstance = null;

function createViewsChart() {
    const ctx = document.getElementById('viewsChart');
    if (!ctx) return;

    const canvas = ctx.getContext('2d');
    if (!canvas) return;

    // 1. تدمير الرسم البياني السابق إذا كان موجوداً لتجنب التداخل
    if (viewsChartInstance) {
        viewsChartInstance.destroy();
        viewsChartInstance = null;
    }

    // 2. جلب مشاهدات فيديوهات المستخدم الحالي
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    const myVideos = (activeUser && typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);

    // 3. تجهيز أيام الأسبوع وبيانات المشاهدات
    const labels = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
    const avgDaily = Math.floor(totalViews / 7);
    const data = totalViews > 0
        ? [
            Math.round(avgDaily * 0.5),
            Math.round(avgDaily * 0.8),
            Math.round(avgDaily * 0.7),
            Math.round(avgDaily * 1.2),
            Math.round(avgDaily * 0.9),
            Math.round(avgDaily * 1.4),
            totalViews
          ]
        : [0, 0, 0, 0, 0, 0, 0];

    // 4. إنشاء الرسم البياني عبر مكتبة Chart.js
    try {
        viewsChartInstance = new Chart(canvas, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'المشاهدات',
                    data: data,
                    borderColor: '#ff6b6b',
                    backgroundColor: 'rgba(255, 107, 107, 0.15)',
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#ff6b6b',
                    pointBorderColor: '#fff',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        rtl: true,
                        callbacks: {
                            label: function(context) {
                                const val = context.parsed.y || 0;
                                return `المشاهدات: ${typeof formatViews === 'function' ? formatViews(val) : val}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#aaa'
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.06)'
                        },
                        ticks: {
                            color: '#aaa',
                            callback: function(value) {
                                return typeof formatViews === 'function' ? formatViews(value) : value;
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('❌ خطأ في إنشاء الرسم البياني:', error);
    }
}
// 1. فتح صفحة السجل
// ========== دوال صفحة السجل ==========
function showHistory() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض سجل ال👁', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('history-page');
    loadHistoryContent();
}

function loadHistoryContent() {
    if (!currentUser) return;

    const historyGrid = document.getElementById('historyVideoGrid');
    if (!historyGrid) return;

    historyGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل سجل المشاهدة...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/history`).orderByChild('watchedAt').once('value')
        .then(snapshot => {
            historyGrid.innerHTML = '';
            const historyData = snapshot.val();

            if (!historyData) {
                historyGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-history"></i>
                        <h3>سجل المشاهدة فارغ</h3>
                        <p>الفيديوهات التي تشاهدها ستظهر هنا تلقائياً</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const historyItems = Object.entries(historyData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { watchedAt: info }) }))
                .sort((a, b) => (b.watchedAt || 0) - (a.watchedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            historyItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                             <div class="suggested-duration">${video.duration || '--:--'}</div>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span><i class="fas fa-clock"></i> تمت المشاهدة ${typeof formatDate === 'function' ? formatDate(item.watchedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                historyGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل السجل:', error);
            historyGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل السجل</p></div>`;
        });
}


function clearWatchHistory() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح سجل ال👁 بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/history`).remove()
        .then(() => {
            showGlobalMessage('تم مسح سجل ال👁 بنجاح', 'success');
            loadHistoryContent();
        })
        .catch(error => {
            console.error('خطأ في مسح السجل:', error);
            showGlobalMessage('تعذر مسح السجل', 'error');
        });
}

// ========== دوال صفحة ال👁 لاحقاً ==========
function showWatchLater() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض قائمة ال👁 لاحقاً', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('watch-later-page');
    loadWatchLaterContent();
}

function loadWatchLaterContent() {
    if (!currentUser) return;

    const watchLaterGrid = document.getElementById('watchLaterVideoGrid');
    if (!watchLaterGrid) return;

    watchLaterGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل قائمة المشاهدة لاحقاً...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/watchLater`).orderByChild('addedAt').once('value')
        .then(snapshot => {
            watchLaterGrid.innerHTML = '';
            const savedData = snapshot.val();

            if (!savedData) {
                watchLaterGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-clock"></i>
                        <h3>لا توجد فيديوهات محفوظة</h3>
                        <p>احفظ الفيديوهات التي تريد مشاهدتها لاحقاً لتجدها هنا</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const savedItems = Object.entries(savedData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { addedAt: info }) }))
                .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            savedItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                        <button class="remove-watch-later-btn" onclick="event.stopPropagation(); toggleWatchLater('${video.id}')" title="إزالة من القائمة">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span>${formatViews(video.views || 0)} 👁</span>
                                <span>•</span>
                                <span>أُضيف ${typeof formatDate === 'function' ? formatDate(item.addedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                watchLaterGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل المشاهدة لاحقاً:', error);
            watchLaterGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل القائمة</p></div>`;
        });
}

function toggleWatchLater(videoId) {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لحفظ الفيديوهات', 'error');
        return;
    }

    const itemRef = database.ref(`users/${currentUser.uid}/watchLater/${videoId}`);
    itemRef.once('value').then(snapshot => {
        if (snapshot.exists()) {
            return itemRef.remove().then(() => {
                showGlobalMessage('تمت الإزالة من ال👁 لاحقاً', 'info');
                const wlPage = document.getElementById('watch-later-page');
                if (wlPage && wlPage.classList.contains('active')) {
                    loadWatchLaterContent();
                }
            });
        } else {
            return itemRef.set({ addedAt: Date.now() }).then(() => {
                showGlobalMessage('تم الحفظ في ال👁 لاحقاً', 'success');
            });
        }
    }).catch(error => {
        console.error('خطأ في تحديث ال👁 لاحقاً:', error);
    });
}

function clearWatchLater() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح قائمة ال👁 لاحقاً بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/watchLater`).remove()
        .then(() => {
            showGlobalMessage('تم مسح القائمة بنجاح', 'success');
            loadWatchLaterContent();
        })
        .catch(error => {
            console.error('خطأ في مسح القائمة:', error);
            showGlobalMessage('تعذر مسح القائمة', 'error');
        });
}


// البحث عن أول رابط صورة صالح
function getValidAvatarUrl(...values) {
    for (const value of values) {
        if (
            typeof value === 'string' &&
            value.trim() &&
            value.trim() !== 'null' &&
            value.trim() !== 'undefined'
        ) {
            return value.trim();
        }
    }

    return '';
}

// إنشاء صورة القناة أو تحديثها
function renderChannelAvatar(element, imageUrl, fallbackLetter = 'ا') {
    if (!element) return;

    element.replaceChildren();
    element.style.backgroundImage = 'none';

    if (!imageUrl) {
        element.textContent = fallbackLetter;
        return;
    }

    const img = document.createElement('img');

    img.src = imageUrl;
    img.alt = 'صورة القناة';

    Object.assign(img.style, {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: '50%',
        display: 'block'
    });

    img.onerror = () => {
        img.remove();
        element.textContent = fallbackLetter;
    };

    element.appendChild(img);
}

// تحديث جميع صور قناة معينة في الصفحة
function syncChannelAvatar(userId, imageUrl, fallbackLetter = 'ا') {
    if (!userId || !imageUrl) return;

    document.querySelectorAll('.channel-avatar-circle[data-user-id]')
        .forEach(element => {
            if (String(element.dataset.userId) === String(userId)) {
                renderChannelAvatar(element, imageUrl, fallbackLetter);
            }
        });
}

// استخراج صورة القناة من جميع المصادر المتاحة
function getChannelAvatarUrl(sub, channelId, activeUser) {
    const channelVideos = Array.isArray(videos)
        ? videos.filter(v => String(v.userId) === String(channelId))
        : [];

    // ابحث عن فيديو يحتوي فعلياً على صورة، وليس أول فيديو فقط
    const videoWithAvatar = channelVideos.find(v =>
        getValidAvatarUrl(
            v.userAvatar,
            v.channelAvatar,
            v.avatar,
            v.photoURL,
            v.photoUrl,
            v.profileImage
        )
    );

    const isMyChannel =
        activeUser && String(channelId) === String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    const myHeaderAvatar = headerImg &&
        headerImg.src &&
        headerImg.src !== window.location.href &&
        headerImg.style.display !== 'none'
            ? headerImg.src
            : '';

    return getValidAvatarUrl(
        // بيانات الاشتراك
        sub.avatar,
        sub.photoURL,
        sub.photoUrl,
        sub.userAvatar,
        sub.channelAvatar,
        sub.profileImage,
        sub.avatarUrl,

        // بيانات فيديوهات القناة
        videoWithAvatar?.userAvatar,
        videoWithAvatar?.channelAvatar,
        videoWithAvatar?.avatar,
        videoWithAvatar?.photoURL,
        videoWithAvatar?.photoUrl,
        videoWithAvatar?.profileImage,

        // بيانات المستخدم الحالي فقط
        isMyChannel ? myHeaderAvatar : '',
        isMyChannel ? activeUser.photoURL : '',
        isMyChannel ? activeUser.photoUrl : '',
        isMyChannel ? activeUser.avatar : ''
    );
}
//**************//
 

  const CLOUDINARY_CLOUD_NAME = "nnag6nrm";
const CLOUDINARY_IMAGE_PRESET = "lebbook_video";
const CLOUDINARY_VIDEO_PRESET = "vedio-Upload";
const CLOUDINARY_IMAGE_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const CLOUDINARY_VIDEO_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
        let videos = [];
        let currentUser = null;
        let selectedAvatarFile = null;
        let currentPlayingVideo = null;
        let userSubscriptions = [];
        let userLikedVideos = [];
        let categories = [];
        let unreadNotificationsCount = 0;

        const ADMIN_UID = '8kAqTJCIQ6aloY0NmumLk12vxNg1';

        document.addEventListener('DOMContentLoaded', function() {
            initializeApp();
        });

        function initializeApp() {
            console.log('🚀 بدء تهيئة التطبيق...');

            setupEventListeners();
            setupAuthStateListener();
            setupAvatarUpload();
            loadCategories();

            const closePlayerBtn = document.getElementById('closePlayer');
            if (closePlayerBtn) {
                closePlayerBtn.addEventListener('click', closeVideoPlayer);
            }

            initializeSearch();
            setupRealtimeListeners();

            loadVideos();

            setTimeout(() => {
                if (isAdmin()) {
                 
                    console.log('🎯 أدوات المدير مفعلة');
                }
            }, 1000);

            console.log('✅ تم تهيئة التطبيق بنجاح');
        }

        function toggleVideoSource() {
            const source = document.querySelector('input[name="videoSource"]:checked').value;
            document.getElementById('youtubeSourceSection').style.display = source === 'youtube' ? 'block' : 'none';
            document.getElementById('cloudinarySourceSection').style.display = source === 'cloudinary' ? 'block' : 'none';
        }
 

async function syncUserAvatars(imageUrl, fallbackLetter = 'ا') {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser?.uid) return;

    const uid = String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    // الصورة الأساسية للحساب الحالي
    const finalUrl =
        imageUrl ||
        (headerImg && headerImg.src !== location.href
            ? headerImg.src
            : '');

    if (!finalUrl || !/^https?:\/\//i.test(finalUrl)) return;

    // تحديث الصورة الأساسية
    if (headerImg) {
        headerImg.src = finalUrl;
        headerImg.style.display = 'block';
    }

    // تحديث عناصر المستخدم الحالي فقط
    const selectors = [
        '.channel-avatar[data-user-id]',
        '.channel-avatar-circle[data-user-id]',
        '.channel-avatar-large[data-user-id]',
        '.comment-avatar[data-user-id]'
    ];

    document.querySelectorAll(selectors.join(',')).forEach(element => {
        if (String(element.dataset.userId) !== uid) return;

        applyPublicAvatar(element, finalUrl, fallbackLetter);
    });

    // تحديث الملف العام ليتمكن الآخرون من رؤية الصورة
    try {
        await database.ref(`publicProfiles/${uid}`).update({
            avatar: finalUrl,
            displayName:
                activeUser.displayName ||
                activeUser.userName ||
                'مستخدم'
        });

        console.log('✅ تمت مزامنة الصورة الأساسية والملف العام:', uid);

    } catch (error) {
        console.error('خطأ في حفظ الصورة العامة:', error);
    }
}

async function loadViewedChannelAvatar(channelUserId, channelName = 'ا') {
    const element = document.getElementById('channelAvatar');

    if (!element || !channelUserId) {
        console.warn('لم يتم تحديد صاحب القناة');
        return;
    }

    const uid = String(channelUserId);

    element.dataset.userId = uid;
    element.textContent = channelName.charAt(0) || 'ا';

    try {
        const snapshot = await database
            .ref(`publicProfiles/${uid}`)
            .once('value');

        const profile = snapshot.val();

        if (element.dataset.userId !== uid) return;

        if (!profile?.avatar) {
            console.warn('لا توجد صورة في publicProfiles:', uid);
            return;
        }

        const img = new Image();

        img.onload = () => {
            if (element.dataset.userId !== uid) return;

            element.replaceChildren(img);
            element.style.backgroundImage = 'none';
        };

        img.onerror = () => {
            console.error('تعذر تحميل صورة القناة:', profile.avatar);
        };

        img.src = profile.avatar;
        img.alt = profile.displayName || channelName;

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            borderRadius: '50%',
            display: 'block'
        });

    } catch (error) {
        console.error('خطأ في تحميل صورة القناة:', error);
    }
}

 
 (function () {
  'use strict';

  // ---- 1. حالة الصوت والتفاعل ----
  if (typeof window.isPreviewMuted === 'undefined') {
    window.isPreviewMuted = true;
  }
  let hasEverInteracted = false;

  document.addEventListener(
    'pointerdown',
    () => {
      hasEverInteracted = true;
    },
    { capture: true, once: true }
  );

  // ---- 2. حالة المعاينة وتتبع الثواني ----
  const previewProgressMap = {};
  let previewStartTime = 0;
  let activeVideoKey = null;
  let activeIsIframe = false;

  function getCurrentElapsedSeconds(videoKey) {
    const base = previewProgressMap[videoKey] || 0;
    if (activeVideoKey === videoKey && activeIsIframe && previewStartTime > 0) {
      return base + Math.floor((Date.now() - previewStartTime) / 1000);
    }
    return base;
  }

  function saveCurrentPreviewProgress() {
    if (activeVideoKey && activeIsIframe && previewStartTime > 0) {
      const elapsedSeconds = Math.floor((Date.now() - previewStartTime) / 1000);
      if (elapsedSeconds > 0) {
        previewProgressMap[activeVideoKey] =
          (previewProgressMap[activeVideoKey] || 0) + elapsedSeconds;
      }
    }
    previewStartTime = 0;
    activeVideoKey = null;
    activeIsIframe = false;
  }

  // ---- 3. بناء رابط يوتيوب الكامل والصحيح (مع www) ----
  function buildYouTubeEmbedUrl(ytId, isMuted, startSec = 0) {
    const startParam = startSec > 0 ? '&start=' + Math.floor(startSec) : '';
    const originParam =
      location.origin && location.origin.startsWith('http')
        ? '&origin=' + encodeURIComponent(location.origin)
        : '';
    const baseYt = ['https://www.youtube.com', 'embed', ytId].join('/');
    return (
      baseYt +
      '?autoplay=1&mute=' +
      (isMuted ? '1' : '0') +
      '&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1' +
      originParam +
      startParam
    );
  }

  // ---- 4. مزامنة الصوت لـ YouTube Iframe و Cloudinary Video ----
  function syncFrameAudio(frame, shouldMute) {
    if (!frame) return;

    if (frame.tagName === 'IFRAME') {
      const ytId = frame.dataset.ytId || extractYouTubeId(frame.src);
      if (!ytId) return;

      // حفظ التقدم الحالي قبل تحديث الإطار حتى يكمل من نفس الثانية
      const currentSec = getCurrentElapsedSeconds(ytId);
      if (activeVideoKey === ytId) {
        previewProgressMap[ytId] = currentSec;
        previewStartTime = Date.now();
      }

      // تحديث الرابط مباشرة داخل نقرة المستخدم يضمن عمل الصوت في Chrome دون توقف
      frame.src = buildYouTubeEmbedUrl(ytId, shouldMute, currentSec);
    } else if (frame.tagName === 'VIDEO') {
      if (shouldMute) {
        frame.muted = true;
        frame.setAttribute('muted', '');
        if (frame.paused) frame.play().catch(() => {});
      } else {
        frame.removeAttribute('muted');
        frame.muted = false;
        frame.volume = 1;

        const p = frame.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            frame.muted = true;
            frame.setAttribute('muted', '');
            window.isPreviewMuted = true;
            const icon = frame.parentElement?.querySelector('.preview-mute-btn i');
            if (icon) icon.className = 'fas fa-volume-mute';
            frame.play().catch(() => {});
          });
        }
      }
    }
  }

  // ---- 5. دوال استخراج المعرّفات ----
  function extractYouTubeId(input) {
    if (!input || typeof input !== 'string') return null;
    const s = input.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.hostname === 'youtu.be') {
        const id = u.pathname.slice(1).split('/')[0];
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    } catch (_) {
      const m = s.match(/(?:v=|\/)([A-Za-z0-9_-]{11})(?:[&?/]|$)/);
      if (m) return m[1];
    }
    return null;
  }

  function normalizeCloudinaryUrl(url) {
    if (!url || !url.includes('cloudinary.com')) return url;
    const qIndex = url.indexOf('?');
    const base = qIndex === -1 ? url : url.slice(0, qIndex);
    const query = qIndex === -1 ? '' : url.slice(qIndex);
    let fixed = base.replace(/\.(jpg|jpeg|png|webp|gif)$/i, '.mp4');
    if (!/\/upload\/[^/]*q_auto/.test(fixed)) {
      fixed = fixed.replace('/upload/', '/upload/q_auto:low,w_480/');
    }
    return fixed + query;
  }

  function buildPreviewHtml(ytId, videoUrl, startSec = 0) {
    const isYt = Boolean(ytId);
    // يوتيوب يبدأ دائماً صامتاً عند التمرير بالماوس حتى لا يحظره Chrome
    const startMuted = window.isPreviewMuted || !hasEverInteracted;
    const muteIcon = startMuted ? 'fa-volume-mute' : 'fa-volume-up';

    const muteBtnHtml = `
      <button type="button" class="preview-mute-btn" title="كتم / تشغيل الصوت">
        <i class="fas ${muteIcon}"></i>
      </button>
    `;

    if (ytId) {
      const ytEmbedSrc = buildYouTubeEmbedUrl(ytId, startMuted, startSec);
      return `
        <iframe class="hover-preview-frame" data-yt-id="${ytId}" style="pointer-events:none;" src="${ytEmbedSrc}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
        ${muteBtnHtml}
      `;
    }

    if (videoUrl) {
      return `
        <video class="hover-preview-frame" style="pointer-events:none;" src="${videoUrl}" muted loop playsinline></video>
        ${muteBtnHtml}
      `;
    }

    return '';
  }

  function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach((v) => {
      v.pause();
      v.muted = true;
      v.removeAttribute('src');
      v.load();
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach((el) => el.remove());
  }

  // ---- 6. بدء المعاينة عند المرور بالماوس ----
  function startCardPreview(card, delay = 300) {
    if (!card || card === window.activePreviewCard) return;

    clearTimeout(window.previewDelayTimer);
    if (window.activePreviewCard) {
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }

    window.activePreviewCard = card;
    const thumbBox = card.querySelector('.video-thumbnail, .suggested-thumbnail');
    if (!thumbBox) return;

    window.previewDelayTimer = setTimeout(() => {
      if (window.activePreviewCard !== card) return;

      const img = thumbBox.querySelector('img');
      const imgSrc = img ? img.src : '';
      const cardId = card.getAttribute('data-video-id');

      let ytId = null;
      let videoUrl = '';
      let foundVideo = null;

      if (typeof videos !== 'undefined' && Array.isArray(videos)) {
       foundVideo = cardId
    ? videos.find(v => String(v.id) === String(cardId))
    : videos.find((v) => {
        if (!v.thumbnail) return false;
        if (v.thumbnail === imgSrc) return true;

        try {
            return new URL(v.thumbnail, location.origin).href === imgSrc;
        } catch {
            return false;
        }
    });
}
      if (foundVideo) {
        const url = foundVideo.url || foundVideo.videoUrl || '';
        const isYouTube =
          foundVideo.platform === 'youtube' ||
          url.includes('youtube.com') ||
          url.includes('youtu.be');

        if (isYouTube) {
          ytId = extractYouTubeId(foundVideo.videoId) || extractYouTubeId(url);
        } else {
          videoUrl = normalizeCloudinaryUrl(url);
        }
      } else if (imgSrc.includes('ytimg.com') || imgSrc.includes('youtube.com')) {
        const ytMatch = imgSrc.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (ytMatch) ytId = ytMatch[1];
      }

      const videoKey = ytId || videoUrl;
      if (!videoKey || thumbBox.querySelector('.hover-preview-frame')) return;

      const savedSeconds = previewProgressMap[videoKey] || 0;
      activeVideoKey = videoKey;
      activeIsIframe = Boolean(ytId);
      previewStartTime = Date.now();

      thumbBox.insertAdjacentHTML('beforeend', buildPreviewHtml(ytId, videoUrl, savedSeconds));
      const frame = thumbBox.querySelector('.hover-preview-frame');
      if (!frame) return;

     if (frame.tagName === 'IFRAME') {

    let revealed = false;

    const reveal = () => {
        if (revealed) return;

        revealed = true;

        setTimeout(() => {
            frame.classList.add('is-ready');
        }, 350);
    };

    frame.addEventListener('load', reveal, { once: true });

    setTimeout(reveal, 1200);

} else {
        const wantSound = !window.isPreviewMuted && hasEverInteracted;

        function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
// تحديث مدة الفيديو في البطاقة العادية
const syncCardDuration = () => {
    const seconds = frame.duration;

    if (!Number.isFinite(seconds) || seconds <= 0) return;

    const formatted = formatDuration(seconds);
    const videoId = foundVideo?.id || cardId;

    if (videoId) {
        updateVideoDuration(videoId, formatted);
    } else {
        const durationEl = card.querySelector('.suggested-duration');
        if (durationEl) {
            durationEl.textContent = formatted;
        }
    }

    console.log('تم استخراج مدة الفيديو:', formatted);
};

// الاستماع لتحميل معلومات الفيديو
frame.addEventListener('loadedmetadata', syncCardDuration);
frame.addEventListener('durationchange', syncCardDuration);

// إذا كانت المدة محملة مسبقاً
if (frame.readyState >= 1) {
    syncCardDuration();
}

        frame.addEventListener('timeupdate', () => {
          if (activeVideoKey === videoKey) {
            previewProgressMap[videoKey] = Math.floor(frame.currentTime);
          }
        });

        frame.addEventListener(
          'playing',
          () => {
            frame.classList.add('is-ready');
            if (wantSound) {
              syncFrameAudio(frame, false);
            }
          },
          { once: true }
        );

        frame.muted = true;
        frame.play().catch(() => {});
      }
    }, delay);
  }

  // ---- 7. مستمعو الأحداث ----
  document.addEventListener('mouseover', (e) => {
    if (window.matchMedia('(hover: none)').matches) return;
    const card = e.target.closest('.video-card, .suggested-video');
    if (card) startCardPreview(card, 10);
     
  });

  document.addEventListener('mouseout', (e) => {
    if (!window.activePreviewCard) return;
    if (!window.activePreviewCard.contains(e.relatedTarget)) {
      clearTimeout(window.previewDelayTimer);
      saveCurrentPreviewProgress();
      stopAndRemovePreview(window.activePreviewCard);
      window.activePreviewCard = null;
    }
  });

  document.addEventListener(
    'click',
    (e) => {
      // أ. زر الصوت
      const muteBtn = e.target.closest('.preview-mute-btn');
      if (muteBtn) {
        e.preventDefault();
        e.stopPropagation();

        hasEverInteracted = true;
        const card = muteBtn.closest('.video-card, .suggested-video');
        const frame = card ? card.querySelector('.hover-preview-frame') : null;
        const icon = muteBtn.querySelector('i');

        const currentlyMuted = icon
          ? icon.classList.contains('fa-volume-mute')
          : window.isPreviewMuted;
        const nextMuted = !currentlyMuted;

        window.isPreviewMuted = nextMuted;

        if (icon) {
          icon.className = nextMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
        }

        syncFrameAudio(frame, nextMuted);
        return;
      }

      // ب. النقر على البطاقة لفتح النافذة العائمة وإيقاف المعاينة
      const card = e.target.closest('.video-card, .suggested-video');
      if (card) {
        clearTimeout(window.previewDelayTimer);
        saveCurrentPreviewProgress();
        stopAndRemovePreview(card);
        window.activePreviewCard = null;
      }
    },
    true
  );

 
// تنسيق المدة
function formatYTCardDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    return hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${mins}:${String(secs).padStart(2, '0')}`;
}


  // ---- 8. تصدير الدوال والمتغيرات ----
  window.previewProgressMap = previewProgressMap;
  window.syncFrameAudio = syncFrameAudio;
  window.stopAndRemovePreview = stopAndRemovePreview;
  window.startCardPreview = startCardPreview;
  window.saveCurrentPreviewProgress = saveCurrentPreviewProgress;
  window.buildPreviewHtml = buildPreviewHtml;
})();


 
       function loadSuggestedVideos(currentVideoId) {
    const suggestedVideosContainer = document.getElementById('suggestedVideos');
    if (!suggestedVideosContainer) return;

    const suggested = videos
        .filter(video => video.id !== currentVideoId)
        .slice(0, 5);

    if (suggested.length === 0) {
        suggestedVideosContainer.innerHTML = `
            <div class="empty-suggestions">
                <i class="fas fa-video-slash"></i>
                <p>لا توجد فيديوهات مقترحة</p>
            </div>
        `;
        return;
    }

    let html = '<h3>فيديوهات مقترحة</h3>';

    suggested.forEach(video => {
        const videoSrc = video.url || video.videoUrl || '';
        html += `
               <div class="suggested-video" data-video-id="${video.id}" onclick="playVideo('${video.id}')">
                  <div class="suggested-thumbnail" style="position: relative; overflow: hidden;">
                    <img src="${video.thumbnail || 'https://placehold.co'}" 
                         alt="${video.title}"
                         onerror="this.src='https://placehold.co'">
                    ${videoSrc ? `
                     
                    ` : ''}
                    <div class="suggested-duration">${video.duration || '--:--'}</div>
                </div>
                <div class="suggested-info">
                    <h4 class="suggested-title">${video.title || 'بدون عنوان'}</h4>
                    <p class="suggested-channel">${video.userName || 'مستخدم'}</p>
                    <div class="suggested-meta">
                        <span>${video.views || 0} 👁</span>
                        <span>•</span>
                        <span>${formatDate(video.createdAt)}</span>
                    </div>
                </div>
            </div>
        `;
    });

       suggestedVideosContainer.innerHTML = html;

    const suggestedCards = suggestedVideosContainer.querySelectorAll('.suggested-video');
    suggested.forEach((video, index) => {
        if (suggestedCards[index]) {
            attachHoverPreview(suggestedCards[index], '.suggested-thumbnail', video);
        }
    });
}




        function showGlobalMessage(message, type = 'info') {

            const existingMessage = document.getElementById('globalMessage');
            if (existingMessage) {
                existingMessage.remove();
            }

            const messageDiv = document.createElement('div');
            messageDiv.id = 'globalMessage';
            messageDiv.className = `global-message ${type}`;
            messageDiv.innerHTML = `
        <div class="message-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="close-message" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

            document.body.appendChild(messageDiv);

            setTimeout(() => {
                if (messageDiv.parentNode) {
                    messageDiv.remove();
                }
            }, 5000);
        }

        function showMessage(elementId, message, type = 'info') {
            const element = document.getElementById(elementId);
            if (!element) return;

            element.innerHTML = `
        <div class="message ${type}">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;

            setTimeout(() => {
                element.innerHTML = '';
            }, 5000);
        }

        function getRandomColor() {
            const colors = [
                '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57',
                '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43',
                '#ee5253', '#10ac84', '#0abde3', '#341f97', '#01a3a4'
            ];
            return colors[Math.floor(Math.random() * colors.length)];
        }

    function setupAuthStateListener() {
    auth.onAuthStateChanged((user) => {
        currentUser = user;
        console.log('🔐 حالة المستخدم:', user ? 'مسجل دخول' : 'غير مسجل');

        updateUI();

        if (user) {
            const firstLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : 'ا';
            // تحديث مبدئي إذا كانت الصورة في حساب Auth
            if (user.photoURL) {
                syncUserAvatars(user.photoURL, firstLetter);
            }

            loadUserData(user.uid);
            loadUserAvatarFromDB(); 
            if (isAdmin()) {
                // أدوات المدير
            }
        } else {
            // إعادة الأيقونات إلى الحرف الافتراضي عند تسجيل الخروج
            syncUserAvatars(null, 'ا');
        }
    });
}



        function setupEventListeners() {

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);

            document.getElementById('commentInput').addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    addComment();
                }
            });

            function isAdmin() {
                return currentUser && currentUser.uid === ADMIN_UID;
            }

         

           

            document.addEventListener('click', function(event) {
                const userDropdown = document.getElementById('userDropdown');
                const notificationsModal = document.getElementById('notificationsModal');
                const userAvatar = document.querySelector('.user-avatar');
                const notificationBtn = document.querySelector('.fa-bell').closest('.icon-btn');

                if (userDropdown && userDropdown.style.display === 'block' &&
                    !userDropdown.contains(event.target) &&
                    !userAvatar.contains(event.target)) {
                    closeUserDropdown();
                }

                if (notificationsModal && notificationsModal.style.display === 'block' &&
                    !notificationsModal.contains(event.target) &&
                    !notificationBtn.contains(event.target)) {
                    closeNotifications();
                }
            });
        }

async function registerUser() {
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;

    if (!name || !email || !password || !confirmPassword) {
        showMessage('registerMessage', 'يرجى ملء جميع الحقول', 'error');
        return;
    }
    if (!validateEmail(email)) {
        showMessage('registerMessage', 'البريد الإلكتروني غير صالح', 'error');
        return;
    }
    if (password.length < 6) {
        showMessage('registerMessage', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
        return;
    }
    if (password !== confirmPassword) {
        showMessage('registerMessage', 'كلمتا المرور غير متطابقتين', 'error');
        return;
    }

    const registerBtn = document.getElementById('registerBtn');
    const originalText = registerBtn.innerHTML;
    registerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري إنشاء الحساب...';
    registerBtn.disabled = true;

    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        await user.updateProfile({ displayName: name });

        let avatarUrl = '';
        if (selectedAvatarFile) {
            try {
                avatarUrl = await uploadToCloudinary(selectedAvatarFile, 'image');
                await user.updateProfile({ photoURL: avatarUrl });
            } catch (err) {
                console.warn('⚠️ فشل رفع الصورة الشخصية:', err);
            }
        }

        await database.ref('users/' + user.uid).set({
            name,
            email,
            avatar: avatarUrl,
            createdAt: new Date().toISOString()
        });

        showMessage('registerMessage', 'تم إنشاء الحساب بنجاح!', 'success');
        setTimeout(() => showPage('home-page'), 1500);
    } catch (error) {
        console.error('❌ خطأ في التسجيل:', error);
        let msg = 'حدث خطأ أثناء إنشاء الحساب';
        if (error.code === 'auth/email-already-in-use') msg = 'البريد الإلكتروني مستخدم بالفعل';
        else if (error.code === 'auth/weak-password') msg = 'كلمة المرور ضعيفة جداً';
        else if (error.code === 'auth/invalid-email') msg = 'البريد الإلكتروني غير صالح';
        showMessage('registerMessage', msg, 'error');
    } finally {
        registerBtn.innerHTML = originalText;
        registerBtn.disabled = false;
    }
}
        async function setUserAsAdmin(targetUserId) {
            if (!currentUser || currentUser.uid !== '8kAqTJCIQ6aloY0NmumLk12vxNg1') {
                console.error('❌ فقط المدير الرئيسي يمكنه تعيين مدراء');
                return;
            }

            try {
                await database.ref('userRoles/' + targetUserId).set(['admin']);
                console.log('✅ تم تعيين المستخدم كمدير:', targetUserId);
            } catch (error) {
                console.error('❌ خطأ في تعيين المدير:', error);
            }
        }

        async function loadUserAvatarFromDB() {
            if (!currentUser) return;
              
            try {
                const userSnapshot = await database.ref('users/' + currentUser.uid).once('value');
                if (userSnapshot.exists()) {
                    const userData = userSnapshot.val();
                    if (userData.avatar) {

                        updateAvatarInUI(userData.avatar);
                    }
                }
            } catch (error) {
                console.error('❌ خطأ في تحميل الصورة من قاعدة البيانات:', error);
            }
        }

       function updateAvatarInUI(avatarUrl) {
    const firstLetter = currentUser && currentUser.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'ا';

    const headerAvatar = document.getElementById('headerAvatarImage');
    const headerIcon = document.getElementById('headerAvatarIcon');

    if (headerAvatar && avatarUrl) {
        headerAvatar.src = avatarUrl;
        headerAvatar.style.display = 'block';
        if (headerIcon) headerIcon.style.display = 'none';
    }

    const profileAvatar = document.getElementById('profileAvatarImage');
    const profileAvatarIcon = document.querySelector('#profileAvatar i');
     
    if (profileAvatar && avatarUrl) {
        profileAvatar.src = avatarUrl;
        profileAvatar.style.display = 'block';
        if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
    }

    syncUserAvatars(avatarUrl, firstLetter);
}

function toArray(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') return Object.values(value);
    return [value];
}

        function loadUserData() {
            if (!currentUser) return;

         database.ref('users/' + currentUser.uid + '/subscriptions').on('value', (snapshot) => {
    userSubscriptions = toArray(snapshot.val());
});

database.ref('users/' + currentUser.uid + '/likedVideos').on('value', (snapshot) => {
    userLikedVideos = toArray(snapshot.val());
});
            loadNotifications();
        }

        function loadCategories() {
            database.ref('categories').once('value')
                .then((snapshot) => {
                    categories = [];
                    if (snapshot.exists()) {
                        snapshot.forEach((childSnapshot) => {
                            categories.push({
                                id: childSnapshot.key,
                                ...childSnapshot.val()
                            });
                        });
                    } else {

                        const defaultCategories = [{
                                name: 'الموسيقى',
                                color: '#ff6b6b'
                            },
                            {
                                name: 'البرمجة',
                                color: '#4ecdc4'
                            },
                            {
                                name: 'الألعاب',
                                color: '#45b7d1'
                            },
                            {
                                name: 'الرياضة',
                                color: '#96ceb4'
                            },
                            {
                                name: 'الطبخ',
                                color: '#feca57'
                            },
                            {
                                name: 'الأخبار',
                                color: '#ff9ff3'
                            },
                            {
                                name: 'المقابلات',
                                color: '#54a0ff'
                            },
                            {
                                name: 'الكوميديا',
                                color: '#5f27cd'
                            },
                            {
                                name: 'التعليم',
                                color: '#00d2d3'
                            }
                        ];

                        defaultCategories.forEach((category, index) => {
                            const categoryId = database.ref('categories').push().key;
                            database.ref('categories/' + categoryId).set({
                                name: category.name,
                                color: category.color,
                                order: index,
                                createdAt: new Date().toISOString()
                            });
                        });

                        loadCategories(); // إعادة تحميل التصنيفات بعد إضافتها
                        return;
                    }

                    updateCategoriesUI();
                })
                .catch((error) => {
                    console.error('Error loading categories:', error);
                });
        }

        function updateCategoriesUI() {

            const categoriesBar = document.getElementById('categoriesBar');
            if (categoriesBar) {

                const allBtn = categoriesBar.querySelector('.category-btn');
                categoriesBar.innerHTML = '';
                categoriesBar.appendChild(allBtn);

                categories.forEach(category => {
                    const categoryBtn = document.createElement('button');
                    categoryBtn.className = 'category-btn';
                    categoryBtn.textContent = category.name;
                    categoryBtn.setAttribute('data-category-id', category.id);
                    categoryBtn.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        this.classList.add('active');
                        filterVideosByCategory(category.id);
                    });
                    categoriesBar.appendChild(categoryBtn);
                });
            }

            const sidebarCategories = document.getElementById('sidebarCategories');
            if (sidebarCategories) {
                sidebarCategories.innerHTML = '';

                categories.forEach(category => {
                    const categoryItem = document.createElement('div');
                    categoryItem.className = 'sidebar-item';
                    categoryItem.innerHTML = `
                        <i class="fas fa-tag" style="color: ${category.color}"></i>
                        <span>${category.name}</span>
                    `;
                    categoryItem.addEventListener('click', function() {
                        document.querySelectorAll('.category-btn').forEach(btn => {
                            btn.classList.remove('active');
                        });
                        const targetBtn = document.querySelector(`.category-btn[data-category-id="${category.id}"]`);
                        if (targetBtn) targetBtn.classList.add('active');
                        filterVideosByCategory(category.id);
                        setActiveSidebarItem(this);
                    });
                    sidebarCategories.appendChild(categoryItem);
                });
            }

            const videoCategorySelect = document.getElementById('videoCategory');
            if (videoCategorySelect) {
                videoCategorySelect.innerHTML = '<option value="">اختر تصنيف</option>';

                categories.forEach(category => {
                    const option = document.createElement('option');
                    option.value = category.id;
                    option.textContent = category.name;
                    videoCategorySelect.appendChild(option);
                });
            }

            updateCategoriesManagementPage();
        }

        function filterVideosByCategory(categoryId) {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '';

            if (categoryId === 'all') {
                videos.forEach(video => {
                    const videoCard = createVideoCard(video);
                    videoGrid.appendChild(videoCard);
                });
                return;
            }

            const filteredVideos = videos.filter(video => video.category === categoryId);

            if (filteredVideos.length === 0) {
                videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات في هذا التصنيف</h3>
                        <p>جرب تصنيفاً آخر أو أضف فيديوهات جديدة</p>
                    </div>
                `;
                return;
            }

            filteredVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                videoGrid.appendChild(videoCard);
            });
        }

        function addCategory() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تصنيف', 'error');
                return;
            }

            const categoryNameInput = document.getElementById('newCategoryName');
            const categoryName = categoryNameInput.value.trim();

            if (!categoryName) {
                showGlobalMessage('يرجى إدخال اسم التصنيف', 'error');
                return;
            }

            const categoryId = database.ref('categories').push().key;
            const categoryData = {
                name: categoryName,
                color: getRandomColor(),
                order: categories.length,
                createdBy: currentUser.uid,
                createdAt: new Date().toISOString()
            };

            database.ref('categories/' + categoryId).set(categoryData)
                .then(() => {
                    showGlobalMessage('تم إضافة التصنيف بنجاح', 'success');
                    categoryNameInput.value = '';
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error adding category:', error);
                    showGlobalMessage('حدث خطأ في إضافة التصنيف', 'error');
                });
        }

        function deleteCategory(categoryId) {
            if (!confirm('هل أنت متأكد من حذف هذا التصنيف؟')) {
                return;
            }

            database.ref('categories/' + categoryId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التصنيف بنجاح', 'success');
                    loadCategories();
                })
                .catch((error) => {
                    console.error('Error deleting category:', error);
                    showGlobalMessage('حدث خطأ في حذف التصنيف', 'error');
                });
        }

        function updateCategoriesManagementPage() {
            const categoriesList = document.getElementById('categoriesList');
            if (!categoriesList) return;

            categoriesList.innerHTML = '';

            categories.forEach(category => {
                const categoryTag = document.createElement('div');
                categoryTag.className = 'category-tag';
                categoryTag.innerHTML = `
                    <span>${category.name}</span>
                    <button class="delete-category" onclick="deleteCategory('${category.id}')">
                        <i class="fas fa-times"></i>
                    </button>
                `;
                categoriesList.appendChild(categoryTag);
            });
        }

        function loadVideos() {
            const videoGrid = document.getElementById('videoGrid');
            if (!videoGrid) return;

            videoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            database.ref('videos').orderByChild('createdAt').limitToLast(50).once('value')
                .then((snapshot) => {
                    videoGrid.innerHTML = '';
                    if (!snapshot.exists()) {
                        videos = [];
                        videoGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>كن أول من يضيف فيديو إلى المنصة</p>
                    </div>`;
                        return;
                    }

                    videos = [];
                    snapshot.forEach(child => {
                        videos.push({
                            id: child.key,
                            ...child.val()
                        });
                    });
                    videos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

                    videos.forEach(video => {
                        const card = createVideoCard(video);
                        if (card) videoGrid.appendChild(card);
                    });

                })
                .catch(error => {
                    console.error('❌ خطأ في تحميل الفيديوهات:', error);
                    videoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل الفيديوهات</h3>
                    <p>يرجى المحاولة مرة أخرى</p>
                </div>`;
                });
        }

 

function playVideo(videoId, fastMode = false) {
  clearTimeout(previewDelayTimer);
if (activePreviewCard) {
    stopAndRemovePreview(activePreviewCard);
    activePreviewCard = null;
}

 const video = videos.find(v => String(v.id) === String(videoId));

if (video && video.userId) {
    loadViewedChannelAvatar(
        video.userId,
        video.userName || 'ا'
    );
}

    currentPlayingVideo = video;

    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');
 
    const videoIframeContainer = document.getElementById('videoIframeContainer');
    const videoTitle = document.getElementById('videoTitle');
    const videoTitlelarge = document.getElementById('videoTitlelarge'); 
    const videoViews = document.getElementById('videoViews');
    const channelName = document.getElementById('channelName');
    const channelAvatar = document.getElementById('channelAvatar');
    const channelSubs = document.getElementById('channelSubs');
    const videoDescription = document.getElementById('videoDescription');
    const likeCount = document.getElementById('likeCount');
    const dislikeCount = document.getElementById('dislikeCount');
    const likeBtn = document.getElementById('likeBtn');
    const dislikeBtn = document.getElementById('dislikeBtn');
    const subscribeBtn = document.getElementById('subscribeBtn');

    videoTitlelarge.textContent = video.title || 'بدون عنوان '; 
    videoTitle.textContent = video.title || 'بدون عنوان';
    videoViews.textContent = `${video.views || 0} 👁`;
    channelName.textContent = video.userName || 'مستخدم';
    channelAvatar.textContent = video.userName ? video.userName.charAt(0) : 'U';
    channelSubs.textContent = `${video.subscribers || '0'} مشترك`;
    videoDescription.textContent = video.description || 'لا يوجد وصف';
    likeCount.textContent = video.likes || 0;
    dislikeCount.textContent = video.dislikes || 0;

    const isLiked = currentUser && userLikedVideos.includes(video.id);
    const isDisliked = currentUser && video.dislikesBy && video.dislikesBy[currentUser.uid];
    const isSubscribed = currentUser && userSubscriptions.includes(video.userId);

    likeBtn.classList.toggle('active', isLiked);
    dislikeBtn.classList.toggle('active', isDisliked);
    subscribeBtn.classList.toggle('subscribed', isSubscribed);
    subscribeBtn.textContent = isSubscribed ? 'مشترك' : 'اشتراك';

    // إظهار نافذة المشغل أولاً قبل تشغيل الفيديو
    if (!fastMode) {
        videoIframeContainer.classList.add('loading');
        videoPlayer.style.display = 'block';
        setTimeout(() => videoPlayer.classList.add('show'), 10);
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleEscapeKey);
    }

    // التبديل بين مشغل كلاوديناري (video) ومشغل يوتيوب (iframe)
 const isCloudinary = video.platform === 'cloudinary' || (video.url && video.url.includes('cloudinary.com'));

    if (isCloudinary && cloudinaryPlayer) {
        // إيقاف يوتيوب تماماً
        videoIframe.src = 'about:blank';
        videoIframe.style.display = 'none';

        // تشغيل كلاوديناري مع إمكانية الكتم والتحكم الكامل
        cloudinaryPlayer.style.display = 'block';
        cloudinaryPlayer.src = video.url;
        cloudinaryPlayer.muted = false;
        cloudinaryPlayer.onloadeddata = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.onerror = () => videoIframeContainer.classList.remove('loading');
        cloudinaryPlayer.play().catch(() => {});
    } else {
        // إيقاف كلاوديناري تماماً
        if (cloudinaryPlayer) {
            cloudinaryPlayer.pause();
            cloudinaryPlayer.muted = true;
            cloudinaryPlayer.src = '';
            cloudinaryPlayer.style.display = 'none';
        }

        // تشغيل يوتيوب
        videoIframe.style.display = 'block';
        videoIframe.src = getVideoEmbedUrl(video) || 'about:blank';
        videoIframe.onload = () => videoIframeContainer.classList.remove('loading');
        videoIframe.onerror = () => videoIframeContainer.classList.remove('loading');
    }

    // تحديث المشاهدات وتسجيل السجل
    if (video.id) {

        const viewsRef = database.ref(
            `videos/${video.id}/views`
        );

        viewsRef.transaction(
            currentViews => {
                return (Number(currentViews) || 0) + 1;
            },
            (error, committed, snapshot) => {

                if (error) {
                    console.error('❌ خطأ تحديث المشاهدات:', error);
                    return;
                }

                if (!committed) return;

                const newViews = Number(snapshot.val()) || 0;

                video.views = newViews;

                if (videoViews) {
                    videoViews.textContent = `${newViews} 👁`;
                }
            }
        );

        // تسجيل سجل المشاهدة
        if (!fastMode && currentUser) {
            database.ref(
                `users/${currentUser.uid}/history/${video.id}`
            ).set({
                watchedAt: Date.now()
            }).catch(error => {
                console.error('خطأ في حفظ سجل المشاهدة:', error);
            });
        }
    }

    // تحميل الفيديوهات المقترحة والتعليقات
    loadSuggestedVideos(video.id);
    loadComments(video.id);

    if (fastMode) {
        const videoContent = document.querySelector(
            '.video-player-content'
        );

        if (videoContent) {
            videoContent.scrollTop = 0;
        }
    }

}
   

 
 function getVideoEmbedUrl(video) {
    if (!video) return 'about:blank';

    if (video.platform === 'youtube' && video.videoId) {
        return `https://www.youtube.com/embed/${video.videoId}?autoplay=1&enablejsapi=1`;
    }

    if (video.platform === 'cloudinary' && video.url) {
        return video.url;
    }

    if (video.url) {
        const url = video.url;
        let id = null;

        if (url.includes('youtu.be/')) {
            id = url.split('youtu.be/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/shorts/')) {
            id = url.split('youtube.com/shorts/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com/embed/')) {
            id = url.split('youtube.com/embed/')[1]?.split(/[?&#]/)[0];
        } else if (url.includes('youtube.com')) {
            id = url.split('v=')[1]?.split(/[?&#]/)[0];
            if (!id) return url; // youtube.com but no recognizable video id
        }

        if (id) {
            return `https://www.youtube.com/embed/${id}?autoplay=1&enablejsapi=1`;
        }
        return url;
    }

    return 'about:blank';
}
        function updateVideoPlayerData(video) {
            
             
            loadSuggestedVideos(video.id);
            loadComments(video.id);

            setTimeout(() => preloadNextVideos(), 1000);
        }

        function incrementVideoViews(videoId) {
            if (videoId) {
                const newViews = (videos.find(v => v.id === videoId)?.views || 0) + 1;
                database.ref('videos/' + videoId).update({
                    views: newViews
                });
            }
        }

       

        function loadComments(videoId) {
            const commentsList = document.getElementById('commentsList');
            if (!commentsList || !videoId) return;

            commentsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التعليقات...</p></div>';

            database.ref('comments/' + videoId).orderByChild('createdAt').limitToLast(20)
                .once('value')
                .then((snapshot) => {
                    commentsList.innerHTML = '';

                    if (!snapshot.exists()) {
                        commentsList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-comment-slash"></i>
                        <h3>لا توجد تعليقات</h3>
                        <p>كن أول من يعلق على هذا الفيديو</p>
                    </div>
                `;
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const comment = childSnapshot.val();
                        const commentElement = createCommentElement(comment);
                        commentsList.appendChild(commentElement);
                    });
                })
                .catch((error) => {
                    console.error('Error loading comments:', error);
                    commentsList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ في تحميل التعليقات</h3>
                </div>
            `;
                });
        }

        function createCommentElement(comment) {
    const commentDiv = document.createElement('div');
    commentDiv.className = 'comment';

    const canDelete = canDeleteComment(comment);
    const isAdminComment = isAdmin();

    // التحقق من وجود صورة للمعلّق (أو أخذ صورتك فوراً إذا كان التعليق لك)
    const isCurrentUser = typeof currentUser !== 'undefined' && currentUser && comment.userId === currentUser.uid;
    const headerImg = document.getElementById('headerAvatarImage');
    const currentUserAvatar = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const avatarUrl = comment.userAvatar || comment.avatar || (isCurrentUser ? currentUserAvatar : null);
    const fallbackLetter = comment.userName ? comment.userName.charAt(0).toUpperCase() : 'U';

    const avatarContent = avatarUrl
        ? `<img src="${avatarUrl}" alt="${comment.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : fallbackLetter;

    commentDiv.innerHTML = `
        <div class="comment-avatar" data-user-id="${comment.userId || ''}">${avatarContent}</div>
        <div class="comment-content">
            <div class="comment-header">
                <div class="comment-author">${comment.userName || 'مستخدم'} 
                    ${isAdminComment ? '<span style="color: #ff4757; margin-right: 5px;"><i class="fas fa-crown"></i></span>' : ''}
                </div>
                <div class="comment-time">${formatDate(comment.createdAt)}</div>
            </div>
            <div class="comment-text">${comment.text}</div>
            <div class="comment-actions">
                <button class="comment-action" onclick="likeComment('${comment.id}')">
                    <i class="far fa-thumbs-up"></i> أعجبني
                </button>
                <button class="comment-action" onclick="replyToComment('${comment.id}')">
                    رد
                </button>
            </div>
        </div>
        ${canDelete ? `
        <button class="delete-comment-btn" onclick="deleteComment('${comment.id}')" title="${isAdmin() ? 'حذف كمدير' : 'حذف التعليق'}">
            <i class="fas fa-times"></i>
        </button>
        ` : ''}
    `;

    return commentDiv;
}


        function addComment() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة تعليق', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const commentInput = document.getElementById('commentInput');
            const text = commentInput.value.trim();

            if (!text) {
                showGlobalMessage('يرجى كتابة تعليق', 'error');
                return;
            }

            const commentId = database.ref().child('comments').push().key;
            const comment = {
                id: commentId,
                videoId: currentPlayingVideo.id,
                userId: currentUser.uid,
                userName: currentUser.displayName || 'مستخدم',
                text: text,
                createdAt: new Date().toISOString(),
                likes: 0
            };

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).set(comment)
                .then(() => {
                    commentInput.value = '';
                    loadComments(currentPlayingVideo.id);

                    if (currentPlayingVideo.userId !== currentUser.uid) {
                        sendNotification(
                            currentPlayingVideo.userId,
                            'comment',
                            `${currentUser.displayName} علق على فيديوك "${currentPlayingVideo.title}"`,
                            currentPlayingVideo.id
                        );
                    }
                })
                .catch((error) => {
                    console.error('Error adding comment:', error);
                    showGlobalMessage('حدث خطأ في إضافة التعليق', 'error');
                });
        }

function toggleComments() {
    const content = document.getElementById('commentsContent');
    const button = document.getElementById('commentsToggleBtn');

    if (!content || !button) return;

    const isHidden = !content.hidden;

    content.hidden = isHidden;

    button.textContent = isHidden ? 'إظهار' : 'إخفاء';

    button.setAttribute(
        'aria-expanded',
        String(!isHidden)
    );
}

        function showVideoInfo(videoId) {
            if (!isAdmin()) return;

            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const videoInfo = `
        معلومات الفيديو:
        - المعرف: ${video.id}
        - العنوان: ${video.title}
        - المستخدم: ${video.userName} (${video.userId})
        - المشاهدات: ${video.views || 0}
        - الإعجابات: ${video.likes || 0}
        - تاريخ الإضافة: ${new Date(video.createdAt).toLocaleString()}
    `;

            alert(videoInfo);
        }

function createVideoCard(video) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card';
    videoCard.setAttribute('data-video-id', String(video.id));

    const activeUser = auth.currentUser || currentUser;
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const adminUser = typeof isAdmin === 'function' ? isAdmin() : false;
    const canDelete = isOwner || adminUser;

    const isLiked = activeUser && Array.isArray(userLikedVideos) && userLikedVideos.includes(video.id);
    const defaultThumb = 'https://placehold.co';

    // تحديد صورة صاحب القناة (من بيانات الفيديو أو من صورة الهيدر إذا كان الفيديو لك)
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    videoCard.innerHTML = `
        <div class="video-thumbnail" style="position: relative; overflow: hidden;">
            <img class="thumb-img" src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}" 
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
             <div class="suggested-duration">${video.duration || '--:--'}</div>
            <div class="video-play-overlay">
                <button class="play-card-btn" onclick="event.stopPropagation(); playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
            </div>
            ${canDelete ? `
            <div class="video-actions-menu">
                <button class="video-action-btn" onclick="event.stopPropagation(); deleteVideo('${video.id}')" title="حذف الفيديو">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ` : ''}
        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span>${video.views || 0} 👁</span>
                    <span>•</span>
                    <span>${typeof formatDate === 'function' ? formatDate(video.createdAt) : ''}</span>
                    ${isLiked ? '<span>•</span><span><i class="fas fa-thumbs-up" style="color: var(--primary-color);"></i></span>' : ''}
                </div>
            </div>
        </div>
    `;

    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });

    return videoCard;
}

(function setupVideoCardAvatars() {

    // ذاكرة مؤقتة لصور القنوات
    const cache = window.publicAvatarCache ||
        (window.publicAvatarCache = new Map());

    async function updateCardAvatar(card) {
        if (!card || !card.isConnected) return;

        const avatar = card.querySelector('.channel-avatar');
        if (!avatar) return;

        const userId = avatar.dataset.userId;
        if (!userId) return;

        try {
            let request = cache.get(userId);

            if (!request) {
                request = database
                    .ref(`publicProfiles/${userId}/avatar`)
                    .once('value')
                    .then(snapshot => snapshot.val() || '')
                    .catch(error => {
                        cache.delete(userId);
                        throw error;
                    });

                cache.set(userId, request);
            }

            const imageUrl = await request;

            if (!imageUrl || !card.isConnected) return;

            const currentAvatar = card.querySelector('.channel-avatar');

            if (!currentAvatar) return;

            // إنشاء الصورة دون التأثير على البطاقة
            const img = new Image();

            img.alt = 'صورة صاحب القناة';

            img.onload = () => {
                if (!card.isConnected) return;

                const target = card.querySelector('.channel-avatar');

                if (target && target.dataset.userId === userId) {
                    target.replaceChildren(img);
                }
            };

            img.src = imageUrl;

        } catch (error) {
            console.warn('تعذر تحميل صورة صاحب الفيديو:', userId, error);
        }
    }

    function scanCards(root) {
        if (!root) return;

        if (root.nodeType === 1 && root.matches('.video-card')) {
            updateCardAvatar(root);
        }

        if (root.querySelectorAll) {
            root.querySelectorAll('.video-card').forEach(updateCardAvatar);
        }
    }

    // مراقبة إنشاء بطاقات الفيديو الجديدة
    if (window.videoCardAvatarObserver) {
        window.videoCardAvatarObserver.disconnect();
    }

    window.videoCardAvatarObserver = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(scanCards);
        });
    });

    window.videoCardAvatarObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    // تحديث البطاقات الموجودة مسبقاً
    document.querySelectorAll('.video-card').forEach(updateCardAvatar);

    console.log('✅ تم تفعيل تحديث صور أصحاب الفيديوهات');

})();


function updateVideoDuration(videoId, formattedDuration) {
    if (
        !videoId ||
        !formattedDuration ||
        formattedDuration === '--:--' ||
        formattedDuration === '0:00'
    ) return;

    const id = String(videoId);

    // تحديث بيانات الفيديو
    const videoObj = Array.isArray(videos)
        ? videos.find(v => String(v.id) === id)
        : null;

    if (videoObj) {
        videoObj.duration = formattedDuration;
    }

    // تحديث البطاقة العادية والمقترحة
    document.querySelectorAll(
        '.video-card[data-video-id], .suggested-video[data-video-id]'
    ).forEach(card => {

        if (String(card.dataset.videoId) !== id) return;

        const durationEl = card.querySelector(
            '.video-duration, .suggested-duration'
        );

        if (durationEl) {
            durationEl.textContent = formattedDuration;
        }
    });

    console.log('✅ تم تحديث المدة:', id, formattedDuration);
}


function stopAndRemovePreview(card) {
    if (!card) return;
    card.querySelectorAll('video.hover-preview-frame').forEach(v => {
        v.pause();
        v.muted = true;
        v.src = '';
    });
    card.querySelectorAll('.hover-preview-frame, .preview-mute-btn').forEach(el => el.remove());
}


        function showVideoActions(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            const isAdminUser = isAdmin();
            const isOwner = currentUser && video.userId === currentUser.uid;

            let message = '';
            if (isAdminUser && !isOwner) {
                message = 'حذف فيديو كمدير';
            } else if (isOwner) {
                message = 'حذف فيديو';
            } else {
                return;
            }

            if (confirm(`${message} - "${video.title}"`)) {
                deleteVideo(videoId);
            }
        }

        function likeComment(commentId) {

            showGlobalMessage('تم الإعجاب بالتعليق', 'success');
        }

        function replyToComment(commentId) {

            showGlobalMessage('سيتم تفعيل خاصية الرد قريباً', 'info');
        }


        function handleEscapeKey(e) {
            if (e.key === 'Escape') {
                closeVideoPlayer();
            }
        }

        function deleteComment(commentId) {
            if (!currentPlayingVideo) return;

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).once('value')
                .then((snapshot) => {
                    if (!snapshot.exists()) {
                        showGlobalMessage('التعليق غير موجود', 'error');
                        return;
                    }

                    const comment = snapshot.val();

                    if (!canDeleteComment(comment)) {
                        showGlobalMessage('ليس لديك صلاحية حذف هذا التعليق', 'error');
                        return;
                    }

                    const isAdminUser = isAdmin();
                    const isOwner = comment.userId === currentUser.uid;

                    let message = 'هل أنت متأكد من حذف هذا التعليق؟';
                    if (isAdminUser && !isOwner) {
                        message = 'حذف التعليق كمدير - هل أنت متأكد؟';
                    }

                    if (!confirm(message)) {
                        return;
                    }

                    return database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove();
                })
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('Error deleting comment:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function toggleSubscribe() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول للاشتراك في القنوات', 'error');
                return;
            }

            if (!currentPlayingVideo) return;

            const userSubsRef = database.ref('users/' + currentUser.uid + '/subscriptions');
            const isSubscribed = userSubscriptions.includes(currentPlayingVideo.userId);
            const subscribeBtn = document.getElementById('subscribeBtn');

            if (isSubscribed) {

                subscribeBtn.classList.remove('subscribed');
                subscribeBtn.textContent = 'اشتراك';
                subscribeBtn.style.background = 'var(--primary-color)';

                userSubsRef.transaction((subs) => {
                    if (subs) {
                        const index = subs.indexOf(currentPlayingVideo.userId);
                        if (index > -1) {
                            subs.splice(index, 1);
                        }
                    }
                    return subs;
                }).then(() => {

                    const index = userSubscriptions.indexOf(currentPlayingVideo.userId);
                    if (index > -1) {
                        userSubscriptions.splice(index, 1);
                    }
                    showGlobalMessage('تم إلغاء الاشتراك', 'info');
                });

            } else {

                subscribeBtn.classList.add('subscribed');
                subscribeBtn.textContent = 'مشترك';
                subscribeBtn.style.background = '#606060';

                userSubsRef.transaction((subs) => {
                    if (!subs) {
                        subs = [];
                    }
                    if (!subs.includes(currentPlayingVideo.userId)) {
                        subs.push(currentPlayingVideo.userId);
                    }
                    return subs;
                }).then(() => {

                    if (!userSubscriptions.includes(currentPlayingVideo.userId)) {
                        userSubscriptions.push(currentPlayingVideo.userId);
                    }
                    showGlobalMessage('تم الاشتراك في القناة', 'success');
                });
            }
        }

        function updateLikeCounter(videoId, newCount) {
            if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                const likeCount = document.getElementById('likeCount');
                if (likeCount) {
                    likeCount.textContent = newCount;
                }
            }

            const videoCard = document.querySelector(`[data-video-id="${videoId}"]`);
            if (videoCard) {
                const metaElement = videoCard.querySelector('.video-meta');
                if (metaElement) {


                }
            }
        }

        function setupRealtimeListeners() {

            database.ref('videos').on('child_changed', (snapshot) => {
                const videoData = snapshot.val();
                updateLikeCounter(snapshot.key, videoData.likes || 0);
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            setupRealtimeListeners();
        });

        function sendNotification(userId, type, message, videoId) {
            const notificationId = database.ref().child('notifications').push().key;
            const notification = {
                id: notificationId,
                userId: userId,
                type: type,
                message: message,
                videoId: videoId,
                read: false,
                createdAt: new Date().toISOString()
            };

            database.ref('notifications/' + userId + '/' + notificationId).set(notification);
        }

        function loadNotifications() {
            if (!currentUser) return;

            const notificationsList = document.getElementById('notificationsList');
            if (!notificationsList) return;

            notificationsList.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل التنبيهات...</p></div>';

            database.ref('notifications/' + currentUser.uid).orderByChild('createdAt').limitToLast(10)
                .once('value')
                .then((snapshot) => {
                    notificationsList.innerHTML = '';
                    unreadNotificationsCount = 0;

                    if (!snapshot.exists()) {
                        notificationsList.innerHTML = `
                            <div class="empty-state">
                                <i class="fas fa-bell-slash"></i>
                                <h3>لا توجد تنبيهات</h3>
                            </div>
                        `;
                        updateNotificationBadge();
                        return;
                    }

                    snapshot.forEach((childSnapshot) => {
                        const notification = childSnapshot.val();
                        if (!notification.read) {
                            unreadNotificationsCount++;
                        }
                        const notificationElement = createNotificationElement(notification);
                        notificationsList.appendChild(notificationElement);
                    });

                    updateNotificationBadge();
                })
                .catch((error) => {
                    console.error('Error loading notifications:', error);
                    notificationsList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-exclamation-triangle"></i>
                            <h3>حدث خطأ في تحميل التنبيهات</h3>
                        </div>
                    `;
                });
        }

        function updateNotificationBadge() {
            const badge = document.getElementById('notificationBadge');
            if (badge) {
                if (unreadNotificationsCount > 0) {
                    badge.textContent = unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount;
                    badge.style.display = 'flex';
                } else {
                    badge.style.display = 'none';
                }
            }
        }

        function createNotificationElement(notification) {
            const notificationDiv = document.createElement('div');
            notificationDiv.className = `notification ${notification.read ? '' : 'unread'}`;

            const icon = notification.type === 'like' ? 'fa-thumbs-up' :
                notification.type === 'comment' ? 'fa-comment' : 'fa-bell';

            notificationDiv.innerHTML = `
                <div class="notification-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-text">${notification.message}</div>
                    <div class="notification-time">${formatDate(notification.createdAt)}</div>
                </div>
                <button class="delete-notification-btn" onclick="event.stopPropagation(); deleteNotification('${notification.id}')">
                    <i class="fas fa-times"></i>
                </button>
            `;

            notificationDiv.addEventListener('click', () => {

                database.ref('notifications/' + currentUser.uid + '/' + notification.id).update({
                    read: true
                });

                if (notification.videoId) {
                    playVideo(notification.videoId);
                    closeNotifications();
                }
            });

            return notificationDiv;
        }

        function deleteNotification(notificationId) {
            if (!currentUser) return;

            database.ref('notifications/' + currentUser.uid + '/' + notificationId).remove()
                .then(() => {
                    loadNotifications();
                })
                .catch((error) => {
                    console.error('Error deleting notification:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيه', 'error');
                });
        }

        function clearAllNotifications() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع التنبيهات؟')) {
                return;
            }

            database.ref('notifications/' + currentUser.uid).remove()
                .then(() => {
                    loadNotifications();
                    showGlobalMessage('تم حذف جميع التنبيهات', 'success');
                })
                .catch((error) => {
                    console.error('Error clearing notifications:', error);
                    showGlobalMessage('حدث خطأ في حذف التنبيهات', 'error');
                });
        }

        function toggleNotifications() {
            const modal = document.getElementById('notificationsModal');
            if (modal.style.display === 'block') {
                closeNotifications();
            } else {
                if (currentUser) {
                    loadNotifications();
                    modal.style.display = 'block';
                    setTimeout(() => {
                        document.addEventListener('click', closeNotificationsOnClickOutside);
                    }, 100);
                } else {
                    showGlobalMessage('يجب تسجيل الدخول لعرض التنبيهات', 'error');
                }
            }
        }

        function closeNotifications() {
            const modal = document.getElementById('notificationsModal');
            modal.style.display = 'none';
            document.removeEventListener('click', closeNotificationsOnClickOutside);
        }

        function closeNotificationsOnClickOutside(event) {
            const modal = document.getElementById('notificationsModal');
            const bellBtn = document.querySelector('.fa-bell').closest('.icon-btn');

            if (modal && !modal.contains(event.target) && !bellBtn.contains(event.target)) {
                closeNotifications();
            }
        }

        function showAddVideoModal() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لإضافة فيديو', 'error');
                return;
            }

            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'block';
        }

        function closeAddVideoModal() {
            const modal = document.getElementById('addVideoModal');
            modal.style.display = 'none';
            document.getElementById('addVideoMessage').innerHTML = '';
            document.getElementById('videoUrl').value = '';
            document.getElementById('videoTitle').value = '';
            document.getElementById('videoDescription').value = '';
        }

        async function addVideo() {
    // 1) التحقق من تسجيل الدخول
    if (typeof currentUser === 'undefined' || !currentUser) {
        showMessage('addVideoMessage', 'يجب تسجيل الدخول لإضافة فيديو', 'error');
        return;
    }

    // 2) قراءة الحقول بأمان
    const source = document.querySelector('input[name="videoSource"]:checked')?.value || 'youtube';
    const titleInput = document.querySelector('#addVideoModal #videoTitle') || document.getElementById('videoTitle');
    const title = (titleInput?.value ?? '').toString().trim();
    const description = (document.getElementById('videoDescription')?.value ?? '').toString().trim();
    const category = document.getElementById('videoCategory')?.value || 'general';

    if (!title) {
        showMessage('addVideoMessage', 'يرجى إدخال عنوان الفيديو', 'error');
        return;
    }

    // 3) تعطيل الزر
    const addBtn = document.querySelector('#addVideoModal .btn-primary');
    if (!addBtn) {
        showMessage('addVideoMessage', 'تعذر العثور على زر الإضافة', 'error');
        return;
    }
    const originalText = addBtn.innerHTML;
    addBtn.disabled = true;

    try {
        // 4) البيانات الأساسية
        let videoData = {
            title,
            description,
            userId: currentUser.uid,
            userName: currentUser.displayName || 'مستخدم',
            views: 0,
            likes: 0,
            dislikes: 0,
            category,
            createdAt: new Date().toISOString(),
            duration: '--:--'
        };

        // 5) حسب المصدر
        if (source === 'youtube') {
            const url = (document.getElementById('videoUrl')?.value ?? '').trim();
            if (!url) throw new Error('يرجى إدخال رابط YouTube');

            const ytMatch = url.match(
                /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
            );
            const videoId = ytMatch ? ytMatch[1] : null;
            if (!videoId) throw new Error('رابط YouTube غير صالح');

            videoData = {
                ...videoData,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                videoId,
                platform: 'youtube',
                thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
            };

        } else { // Cloudinary
            const fileInput = document.getElementById('videoFileInput');
            const file = fileInput?.files?.[0];
            if (!file) throw new Error('يرجى اختيار ملف فيديو');
            if (!file.type.startsWith('video/')) throw new Error('الملف المختار ليس فيديو');

            const progressEl = document.getElementById('videoUploadProgress');
            addBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الرفع...';
            showMessage('addVideoMessage', 'جاري رفع الفيديو إلى Cloudinary...', 'info');

           const result = await uploadToCloudinary(
    file,
    'video',
    (percent) => {
        if (progressEl) progressEl.textContent = `نسبة الرفع: ${percent}%`;
        addBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${percent}%`;
    }
);
            const durationText = result.duration
                ? `${Math.floor(result.duration / 60)}:${String(Math.floor(result.duration % 60)).padStart(2, '0')}`
                : '--:--';

            videoData = {
                ...videoData,
                url: result.secureUrl,
                videoId: result.publicId,
                platform: 'cloudinary',
                thumbnail: result.thumbnail,
                resourceType: 'video',
                duration: durationText
            };
        }

        // 6) الحفظ في قاعدة البيانات
        const videoRef = database.ref('videos').push();
        await videoRef.set(videoData);

        // 7) نجاح
        showMessage('addVideoMessage', 'تم رفع وإضافة الفيديو بنجاح!', 'success');
        setTimeout(() => {
            const progressEl = document.getElementById('videoUploadProgress');
            if (progressEl) progressEl.textContent = '';
            if (typeof closeAddVideoModal === 'function') closeAddVideoModal();
            if (typeof loadVideos === 'function') loadVideos();
        }, 1500);

    } catch (error) {
        console.error('❌ خطأ في إضافة الفيديو:', error);
        showMessage('addVideoMessage', error.message || 'حدث خطأ في إضافة الفيديو', 'error');
    } finally {
        addBtn.innerHTML = originalText;
        addBtn.disabled = false;
    }
}

        function deleteVideo(videoId) {
            const video = videos.find(v => v.id === videoId);
            if (!video) return;

            if (!canDeleteVideo(video)) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            const message = isAdmin() && currentUser.uid !== video.userId ?
                'هل أنت متأكد من حذف هذا الفيديو كمدير؟' :
                'هل أنت متأكد من حذف هذا الفيديو؟';

            if (!confirm(message)) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function deleteAllMyVideos() {
            if (!currentUser) return;

            if (!confirm('هل أنت متأكد من حذف جميع فيديوهاتك؟ لا يمكن التراجع عن هذا الإجراء.')) {
                return;
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);

            if (userVideos.length === 0) {
                showGlobalMessage('لا توجد فيديوهات لحذفها', 'info');
                return;
            }

            let deletePromises = userVideos.map(video =>
                database.ref('videos/' + video.id).remove()
            );

            Promise.all(deletePromises)
                .then(() => {
                    showGlobalMessage('تم حذف جميع فيديوهاتك بنجاح', 'success');
                    loadVideos();
                    if (currentPlayingVideo && userVideos.some(v => v.id === currentPlayingVideo.id)) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('Error deleting all videos:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديوهات', 'error');
                });
        }

        function showLikedVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الفيديوهات المعجبة', 'error');
                return;
            }

            showPage('liked-videos-page');
            const grid = document.getElementById('likedVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const likedVideos = videos.filter(video => userLikedVideos.includes(video.id));

            if (likedVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-thumbs-up"></i>
                        <h3>لا توجد فيديوهات معجبة</h3>
                        <p>سيظهر هنا الفيديوهات التي تعجب بها</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            likedVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showMyVideos() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض فيديوهاتك', 'error');
                return;
            }

            showPage('my-videos-page');
            const grid = document.getElementById('myVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            const myVideos = videos.filter(video => video.userId === currentUser.uid);

            if (myVideos.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video"></i>
                        <h3>لا توجد فيديوهات</h3>
                        <p>يمكنك إضافة فيديوهات جديدة باستخدام زر الكاميرا</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = '';
            myVideos.forEach(video => {
                const videoCard = createVideoCard(video);
                grid.appendChild(videoCard);
            });
        }

        function showProfile() {
            if (!currentUser) {
                showGlobalMessage('يجب تسجيل الدخول لعرض الملف الشخصي', 'error');
                return;
            }

            showPage('profile-page');

            document.getElementById('profileName').textContent = currentUser.displayName || 'مستخدم';
            document.getElementById('profileEmail').textContent = currentUser.email;

            const profileAvatar = document.getElementById('profileAvatarImage');
            const profileAvatarIcon = document.querySelector('#profileAvatar i');

            if (currentUser.photoURL) {
                profileAvatar.src = currentUser.photoURL;
                profileAvatar.style.display = 'block';
                profileAvatarIcon.style.display = 'none';
            } else {
                profileAvatar.style.display = 'none';
                profileAvatarIcon.style.display = 'block';
            }

            const userVideos = videos.filter(video => video.userId === currentUser.uid);
            document.getElementById('videosCount').textContent = userVideos.length;

            let totalLikes = 0;
            userVideos.forEach(video => {
                totalLikes += video.likes || 0;
            });
            document.getElementById('likesCount').textContent = totalLikes;

            document.getElementById('subscribersCount').textContent = '0';
        }

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
}
        function setActiveSidebarItem(element) {
            document.querySelectorAll('.sidebar-item').forEach(item => {
                item.classList.remove('active');
            });
            element.classList.add('active');
        }

        

         
       
        function formatDate(dateString) {
    if (!dateString) return 'Unknown date';

    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;

    const weeks = Math.floor(diffDays / 7);
    if (diffDays < 30) return `${weeks} week${weeks > 1 ? 's' : ''} ago`;

    const months = Math.floor(diffDays / 30);
    if (diffDays < 365) return `${months} month${months > 1 ? 's' : ''} ago`;

    const years = Math.floor(diffDays / 365);
    return `${years} year${years > 1 ? 's' : ''} ago`;
}


       function showPage(pageId) {
    console.log('🔄 جاري إظهار الصفحة:', pageId);

       const allPages = [
        'home-page',
        'trending-page',
        'subscriptions-page',
        'Maktaba-page',           
        'history-page',
        'watch-later-page',
        'profile-page',
        'liked-videos-page',
        'my-videos-page',
        'login-page',
        'register-page'
    ];


    allPages.forEach(page => {
        const pageElement = document.getElementById(page);
        if (pageElement) {
            pageElement.style.display = 'none';
            pageElement.classList.remove('active');
            console.log('👻 أخفيت:', page);
        }
    });

    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.style.display = 'block';
        targetPage.classList.add('active');
        console.log('🎯 أظهرت:', pageId);

        if (pageId !== 'login-page' && pageId !== 'register-page') {
            const mainContent = document.getElementById('mainContent');
            if (mainContent) {
                mainContent.style.display = 'block';
            }
        }
    }

    if (typeof closeUserDropdown === 'function') closeUserDropdown();
    if (typeof closeNotifications === 'function') closeNotifications();
}


        function toggleSidebar() {
            const sidebar = document.getElementById('sidebar');
            const mainContent = document.getElementById('mainContent');

            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('expanded');
        }

      function closeVideoPlayer() {
    const videoPlayer = document.getElementById('videoPlayer');
    const videoIframe = document.getElementById('videoIframe');
    const cloudinaryPlayer = document.getElementById('cloudinaryPlayer');

    if (cloudinaryPlayer) {
        cloudinaryPlayer.pause();
        cloudinaryPlayer.muted = true;
        cloudinaryPlayer.src = '';
    }

    if (videoIframe) {
        videoIframe.src = 'about:blank';
    }

    videoPlayer.classList.remove('show');

    setTimeout(() => {
        videoPlayer.style.display = 'none';
        document.body.style.overflow = 'auto';
        currentPlayingVideo = null;
        document.removeEventListener('keydown', handleEscapeKey);
    }, 300);
}



        function toggleUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                if (dropdown.style.display === 'block') {
                    dropdown.style.display = 'none';
                } else {
                    dropdown.style.display = 'block';

                    setTimeout(() => {
                        document.addEventListener('click', closeDropdownOnClickOutside);
                    }, 100);
                }
            }
        }

        function closeDropdownOnClickOutside(event) {
            const dropdown = document.getElementById('userDropdown');
            const avatar = document.querySelector('.user-avatar');

            if (dropdown && !dropdown.contains(event.target) && !avatar.contains(event.target)) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeUserDropdown() {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) {
                dropdown.style.display = 'none';
                document.removeEventListener('click', closeDropdownOnClickOutside);
            }
        }

        function closeAllDropdowns(event) {
            closeUserDropdown();
            closeNotifications();
        }

      
async function loginUser() {
    const msgBox = document.getElementById('loginMessage');
    
    try {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            if (typeof showMessage === 'function') {
                showMessage('loginMessage', 'يرجى ملء جميع الحقول المطلوبة', 'error');
            } else if (msgBox) {
                msgBox.style.display = 'block';
                msgBox.innerText = 'يرجى ملء جميع الحقول المطلوبة';
            }
            return;
        }

        // التحقق من وجود Firebase
        if (typeof auth === 'undefined') {
            throw new Error('متغير auth غير معرّف! تأكد من تهيئة Firebase قبل هذا الكود.');
        }

        const loginBtn = document.getElementById('loginBtn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري تسجيل الدخول...';
        loginBtn.disabled = true;

        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        const user = userCredential.user;

        if (typeof database !== 'undefined') {
            await database.ref('users/' + user.uid).update({
                lastLogin: new Date().toISOString()
            });
        }

        showMessage('loginMessage', 'تم تسجيل الدخول بنجاح!', 'success');

        setTimeout(() => {
            showPage('home-page');
        }, 1500);

    } catch (error) {
        // إظهار الخطأ الحقيقي مباشرة على الشاشة
        if (msgBox) {
            msgBox.style.display = 'block';
            msgBox.style.color = 'red';
            msgBox.innerText = 'السبب التقني: ' + (error.code || '') + ' - ' + error.message;
        } else {
            alert('خطأ: ' + error.message);
        }
    } finally {
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn) {
            loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> تسجيل الدخول';
            loginBtn.disabled = false;
        }
    }
}

        function logout() {
            auth.signOut()
                .then(() => {
                    showGlobalMessage('تم تسجيل الخروج بنجاح', 'success');
                    showPage('home-page');
                })
                .catch((error) => {
                    console.error('❌ خطأ في تسجيل الخروج:', error);
                    showGlobalMessage('حدث خطأ أثناء تسجيل الخروج', 'error');
                });
        }

        function updateUI() {
            const isLoggedIn = !!currentUser;

            document.getElementById('loginDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('registerDropdownBtn').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('profileDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('myVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('likedVideosBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('logoutDropdownBtn').style.display = isLoggedIn ? 'block' : 'none';
            document.querySelector('.user-dropdown-divider').style.display = isLoggedIn ? 'block' : 'none';

            if (isAdmin()) {
                const userAvatar = document.querySelector('.user-avatar');
                userAvatar.style.border = '2px solid #ff4757';
                userAvatar.title = 'مدير النظام';

                const adminItem = document.getElementById('adminDropdownBtn') || createAdminDropdownItem();
                adminItem.style.display = 'block';
            }

            updateHeaderAvatar();
        }

        function createAdminDropdownItem() {
            const adminItem = document.createElement('div');
            adminItem.id = 'adminDropdownBtn';
            adminItem.className = 'user-dropdown-item';
            adminItem.innerHTML = `
        <i class="fas fa-crown" style="color: #ff4757;"></i>
        <span style="color: #ff4757;">لوحة المدير</span>
    `;
            adminItem.onclick = () => {
                showAdminPanel();
                closeUserDropdown();
            };

            const dropdown = document.getElementById('userDropdown');
            dropdown.insertBefore(adminItem, dropdown.firstChild);

            return adminItem;
        }

        function updateHeaderAvatar() {
            const avatarIcon = document.getElementById('headerAvatarIcon');
            const avatarImage = document.getElementById('headerAvatarImage');

            if (currentUser && currentUser.photoURL) {
                avatarImage.src = currentUser.photoURL;
                avatarImage.style.display = 'block';
                avatarIcon.style.display = 'none';
            } else {
                avatarImage.style.display = 'none';
                avatarIcon.style.display = 'block';
            }
        }

        function validateEmail(email) {
            const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return re.test(email);
        }

        function adminDeleteComment(commentId) {
            if (!isAdmin() || !currentPlayingVideo) return;

            if (!confirm('هل أنت متأكد من حذف هذا التعليق كمدير؟')) {
                return;
            }

            database.ref('comments/' + currentPlayingVideo.id + '/' + commentId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف التعليق بنجاح كمدير', 'success');
                    loadComments(currentPlayingVideo.id);
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف التعليق:', error);
                    showGlobalMessage('حدث خطأ في حذف التعليق', 'error');
                });
        }

        function showAdminPanel() {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية الوصول إلى لوحة المدير', 'error');
                return;
            }

            let adminPanel = document.getElementById('adminPanel');

            if (!adminPanel) {
                adminPanel = document.createElement('div');
                adminPanel.id = 'adminPanel';
                adminPanel.className = 'admin-panel';
                adminPanel.innerHTML = `
            <div class="admin-panel-content">
                <div class="admin-header">
                    <h2><i class="fas fa-crown"></i> لوحة تحكم المدير</h2>
                    <button class="close-admin-btn" onclick="closeAdminPanel()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="admin-stats">
                    <div class="stat-card">
                        <h3>${videos.length}</h3>
                        <p>إجمالي الفيديوهات</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalUsers()}</h3>
                        <p>عدد المستخدمين</p>
                    </div>
                    <div class="stat-card">
                        <h3>${getTotalComments()}</h3>
                        <p>إجمالي التعليقات</p>
                    </div>
                </div>
                <div class="admin-actions">
                    <button class="btn btn-danger" onclick="showAllVideosForAdmin()">
                        <i class="fas fa-video"></i> إدارة جميع الفيديوهات
                    </button>
                    <button class="btn btn-warning" onclick="showAllUsers()">
                        <i class="fas fa-users"></i> إدارة المستخدمين
                    </button>
                </div>
            </div>
        `;
                document.body.appendChild(adminPanel);
            }

            adminPanel.style.display = 'block';
        }

        function closeAdminPanel() {
            const adminPanel = document.getElementById('adminPanel');
            if (adminPanel) {
                adminPanel.style.display = 'none';
            }
        }

        function showAllVideosForAdmin() {
            closeAdminPanel();

            const adminVideosHTML = `
        <div class="admin-videos-page">
            <div class="page-header">
                <button class="back-btn" onclick="showAdminPanel()">
                    <i class="fas fa-arrow-right"></i>
                </button>
                <h2>إدارة جميع الفيديوهات</h2>
            </div>
            <div class="admin-videos-grid" id="adminVideosGrid">
                
            </div>
        </div>
    `;

            document.getElementById('mainContent').innerHTML = adminVideosHTML;
            loadAdminVideos();
        }

        function loadAdminVideos() {
            const grid = document.getElementById('adminVideosGrid');
            if (!grid) return;

            grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';

            setTimeout(() => {
                grid.innerHTML = '';
                videos.forEach(video => {
                    const adminVideoCard = createAdminVideoCard(video);
                    grid.appendChild(adminVideoCard);
                });
            }, 1000);
        }

        function createAdminVideoCard(video) {
            const card = document.createElement('div');
            card.className = 'admin-video-card';
            card.innerHTML = `
        <div class="admin-video-thumbnail">
            <img src="${video.thumbnail}" alt="${video.title}">
            <div class="admin-video-overlay">
                <button class="btn btn-sm btn-primary" onclick="playVideo('${video.id}')">
                    <i class="fas fa-play"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="adminDeleteVideo('${video.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
        <div class="admin-video-info">
            <h4>${video.title}</h4>
            <p>بواسطة: ${video.userName}</p>
            <p>المشاهدات: ${video.views || 0}</p>
            <p>الإعجابات: ${video.likes || 0}</p>
            <small>${formatDate(video.createdAt)}</small>
        </div>
    `;
            return card;
        }

        function adminDeleteVideo(videoId) {
            if (!isAdmin()) {
                showGlobalMessage('ليس لديك صلاحية حذف هذا الفيديو', 'error');
                return;
            }

            if (!confirm('هل أنت متأكد من حذف هذا الفيديو كمدير؟')) {
                return;
            }

            database.ref('videos/' + videoId).remove()
                .then(() => {
                    showGlobalMessage('تم حذف الفيديو بنجاح كمدير', 'success');
                    loadVideos();
                    if (currentPlayingVideo && currentPlayingVideo.id === videoId) {
                        closeVideoPlayer();
                    }
                })
                .catch((error) => {
                    console.error('❌ خطأ في حذف الفيديو:', error);
                    showGlobalMessage('حدث خطأ في حذف الفيديو', 'error');
                });
        }

        function getTotalUsers() {

            return 'N/A';
        }

        function getTotalComments() {
            let total = 0;
            videos.forEach(video => {

                total += video.commentsCount || 0;
            });
            return total;
        }

        function setupAvatarUpload() {

            document.getElementById('profileAvatarFileInput').addEventListener('change', handleProfileAvatarUpload);

            document.getElementById('avatarFileInput').addEventListener('change', handleAvatarUpload);
        }

        function handleAvatarUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                showMessage('registerMessage', 'يرجى اختيار ملف صورة فقط', 'error');
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                showMessage('registerMessage', 'حجم الصورة يجب أن يكون أقل من 2MB', 'error');
                return;
            }

            selectedAvatarFile = file;

            const reader = new FileReader();
            reader.onload = function(e) {
                const preview = document.getElementById('avatarPreviewImage');
                const icon = document.querySelector('#avatarPreview i');

                preview.src = e.target.result;
                preview.style.display = 'block';
                if (icon) icon.style.display = 'none';
            };
            reader.readAsDataURL(file);
        }

 async function handleProfileAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showGlobalMessage('يرجى اختيار ملف صورة فقط', 'error');
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showGlobalMessage('حجم الصورة يجب أن يكون أقل من 5MB', 'error');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.getElementById('profileAvatarImage');
        const icon = document.querySelector('#profileAvatar i');
        if (preview) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        }
        if (icon) icon.style.display = 'none';
    };
    reader.readAsDataURL(file);

    try {
        showGlobalMessage('جاري رفع الصورة إلى Cloudinary...', 'info');
        const uploadResult = await uploadToCloudinary(file, 'image');
        console.log('📦 استجابة Cloudinary:', uploadResult);

        let finalAvatarUrl = null;
        if (typeof uploadResult === 'string') {
            finalAvatarUrl = uploadResult;
        } else if (uploadResult && typeof uploadResult === 'object') {
            finalAvatarUrl = uploadResult.secure_url 
                || uploadResult.url 
                || uploadResult.imageUrl 
                || uploadResult.downloadURL 
                || uploadResult.link
                || Object.values(uploadResult).find(val => typeof val === 'string' && val.startsWith('http'));
        }

        if (!finalAvatarUrl || typeof finalAvatarUrl !== 'string') {
            throw new Error('لم يتم الحصول على رابط صورة صالح من Cloudinary');
        }

        await currentUser.updateProfile({
            photoURL: finalAvatarUrl
        });
        await database.ref('users/' + currentUser.uid).update({
            avatar: finalAvatarUrl,
            updatedAt: new Date().toISOString()
        });

        if (typeof updateAvatarInUI === 'function') {
            updateAvatarInUI(finalAvatarUrl);
        }
        if (typeof updateHeaderAvatar === 'function') {
            updateHeaderAvatar();
        }

        showGlobalMessage('تم تحديث الصورة الشخصية بنجاح', 'success');
    } catch (error) {
        console.error('❌ خطأ في رفع الصورة:', error);
        showGlobalMessage('حدث خطأ في رفع الصورة، حاول مرة أخرى', 'error');
    }
}



       async function uploadToCloudinary(file, resourceType = 'video', onProgress = null) {
    if (!file) throw new Error('لم يتم اختيار ملف');
    if (resourceType === 'video' && !file.type.startsWith('video/')) {
        throw new Error('الملف المختار ليس فيديو');
    }

    const endpoint = resourceType === 'video' ? CLOUDINARY_VIDEO_URL : CLOUDINARY_IMAGE_URL;
    const preset = resourceType === 'video' ? CLOUDINARY_VIDEO_PRESET : CLOUDINARY_IMAGE_PRESET;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', preset);

    // استخدم XHR لدعم onProgress
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', endpoint, true);

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && typeof onProgress === 'function') {
                onProgress(((event.loaded / event.total) * 100).toFixed(1));
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (!data.secure_url) {
                        reject(new Error('لم يتم استلام رابط من Cloudinary'));
                        return;
                    }
                    const thumbnail = resourceType === 'video'
                        ? data.secure_url
                            .replace('/video/upload/', '/video/upload/so_2,w_640,h_360,c_fill/')
                            .replace(/\.(mp4|webm|mov|avi|mkv)$/i, '.jpg')
                        : data.secure_url;

                    resolve({
                        secureUrl: data.secure_url,
                        publicId: data.public_id,
                        duration: data.duration || 0,
                        thumbnail
                    });
                } catch (e) {
                    reject(new Error('تعذر تحليل استجابة Cloudinary'));
                }
            } else {
                let msg = `فشل الرفع إلى Cloudinary (${xhr.status})`;
                try {
                    const err = JSON.parse(xhr.responseText);
                    if (err?.error?.message) msg = err.error.message;
                } catch (_) {}
                reject(new Error(msg));
            }
        };

        xhr.onerror = () => reject(new Error('انقطع الاتصال أثناء رفع الفيديو'));
        xhr.send(formData);
    });
}
        function loadLocalAvatar() {
            if (!currentUser) return;

            const savedAvatar = localStorage.getItem(`user_avatar_${currentUser.uid}`);
            if (savedAvatar) {
                const profileAvatar = document.getElementById('profileAvatarImage');
                const headerAvatar = document.getElementById('headerAvatarImage');
                const profileAvatarIcon = document.querySelector('#profileAvatar i');
                const headerIcon = document.getElementById('headerAvatarIcon');

                if (profileAvatar) {
                    profileAvatar.src = savedAvatar;
                    profileAvatar.style.display = 'block';
                    if (profileAvatarIcon) profileAvatarIcon.style.display = 'none';
                }
                if (headerAvatar) {
                    headerAvatar.src = savedAvatar;
                    headerAvatar.style.display = 'block';
                    if (headerIcon) headerIcon.style.display = 'none';
                }
            }
        }

       async function fetchVideoInfo() {
    const url = document.getElementById('videoUrl').value.trim();
    const fetchBtn = document.getElementById('fetchInfoBtn');
    const originalText = fetchBtn.innerHTML;

    if (!url) {
        showMessage('addVideoMessage', 'يرجى إدخال رابط YouTube أولاً', 'error');
        return;
    }

    // استخراج معرف الفيديو من رابط YouTube
    let videoId = null;
    if (url.includes('youtube.com/watch?v=')) {
        videoId = url.split('v=')[1]?.split('&')[0];
    } else if (url.includes('youtu.be/')) {
        videoId = url.split('youtu.be/')[1]?.split('?')[0];
    }

    if (!videoId) {
        showMessage('addVideoMessage', 'رابط YouTube غير صالح', 'error');
        return;
    }

    try {
        // عرض حالة التحميل
        fetchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الجلب...';
        fetchBtn.disabled = true;

        // استخدام YouTube oEmbed API للحصول على المعلومات الأساسية
        const oEmbedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        
        const response = await fetch(oEmbedUrl);
        
        if (!response.ok) {
            throw new Error('لم يتم العثور على الفيديو');
        }

        const data = await response.json();
        
        // تعبئة الحقول بالمعلومات المستخرجة
        document.getElementById('videoTitle').value = data.title || '';
 document.getElementById('videoDescription').value = data.author_name ? `بواسطة: ${data.author_name}` : '';
        
        showMessage('addVideoMessage', 'تم جلب معلومات الفيديو بنجاح!', 'success');
        
    } catch (error) {
        console.error('❌ خطأ في جلب معلومات الفيديو:', error);
        
        // محاولة بديلة باستخدام iframe
        try {
            await fetchVideoInfoAlternative(videoId);
        } catch (altError) {
            showMessage('addVideoMessage', 'تعذر جلب معلومات الفيديو تلقائياً. يرجى ملء البيانات يدوياً.', 'error');
        }
    } finally {
        // إعادة تعيين حالة الزر
        fetchBtn.innerHTML = originalText;
        fetchBtn.disabled = false;
    }
}

        
        function isValidYouTubeUrl(url) {
            const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
            return youtubeRegex.test(url);
        }

        document.getElementById('videoUrl').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                fetchVideoInfo();
            }
        });
window.addEventListener('load', () => {
    setTimeout(() => {
        const searchInput = document.querySelector('.search-box input');
        if (searchInput && searchInput.value.includes('@')) {
            searchInput.value = '';
        }
    }, 150);
});

        function searchVideos() {
            const searchInput = document.querySelector('.search-box input');
            const searchTerm = searchInput.value.trim();

            if (!searchTerm) {
                showSearchMessage('يرجى إدخال كلمة للبحث', 'info');
                return;
            }

            performSearch(searchTerm);
        }

        function performSearch(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const searchBtn = document.querySelector('.search-btn');

            searchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            searchBtn.disabled = true;

            videoGrid.style.opacity = '0.5';
            videoGrid.style.transform = 'scale(0.98)';

            setTimeout(() => {
                const filteredVideos = filterVideosBySearch(searchTerm);
                displaySearchResults(filteredVideos, searchTerm);

                searchBtn.innerHTML = '<i class="fas fa-search"></i>';
                searchBtn.disabled = false;

                videoGrid.style.opacity = '1';
                videoGrid.style.transform = 'scale(1)';
            }, 800);
        }

        function filterVideosBySearch(searchTerm) {
            if (!searchTerm) return videos;

            const searchLower = searchTerm.toLowerCase();

            return videos.filter(video => {
                const title = video.title ? video.title.toLowerCase() : '';
                const description = video.description ? video.description.toLowerCase() : '';
                const channel = video.userName ? video.userName.toLowerCase() : '';
                const category = getCategoryName(video.category)?.toLowerCase() || '';

                return title.includes(searchLower) ||
                    description.includes(searchLower) ||
                    channel.includes(searchLower) ||
                    category.includes(searchLower);
            });
        }

        function displaySearchResults(filteredVideos, searchTerm) {
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            if (categoriesBar) {
                categoriesBar.style.opacity = '0.3';
                categoriesBar.style.pointerEvents = 'none';
            }

            videoGrid.innerHTML = '';

            if (filteredVideos.length === 0) {
                showNoResultsMessage(searchTerm);
                return;
            }

            showSearchMessage(`تم العثور على ${filteredVideos.length} فيديو لكلمة "${searchTerm}"`, 'success');

            filteredVideos.forEach((video, index) => {
                const videoCard = createVideoCard(video);

                videoCard.style.animationDelay = `${index * 0.1}s`;
                videoCard.classList.add('search-result-item');

                videoGrid.appendChild(videoCard);
            });

            addShowAllButton();
        }

        function showNoResultsMessage(searchTerm) {
            const videoGrid = document.getElementById('videoGrid');

            videoGrid.innerHTML = `
        <div class="empty-state search-empty-state">
            <i class="fas fa-search"></i>
            <h3>لا توجد نتائج للبحث</h3>
            <p>لم نتمكن من العثور على أي فيديو لكلمة "<strong>${searchTerm}</strong>"</p>
            <div class="search-suggestions">
                <p>جرب ما يلي:</p>
                <ul>
                    <li>التأكد من كتابة الكلمة بشكل صحيح</li>
                    <li>استخدام كلمات بحثية أخرى</li>
                    <li>البحث بكلمة أقل تحديداً</li>
                </ul>
            </div>
            <button class="btn btn-primary" onclick="clearSearch()">
                <i class="fas fa-times"></i> مسح البحث
            </button>
        </div>
    `;
        }

        function clearSearch() {
            const searchInput = document.querySelector('.search-box input');
            const videoGrid = document.getElementById('videoGrid');
            const categoriesBar = document.getElementById('categoriesBar');

            searchInput.value = '';

            if (categoriesBar) {
                categoriesBar.style.opacity = '1';
                categoriesBar.style.pointerEvents = 'auto';
            }

            hideSearchMessage();

            loadVideos();
        }

        function showSearchMessage(text, type) {
            let messageDiv = document.getElementById('searchMessage');

            if (!messageDiv) {
                messageDiv = document.createElement('div');
                messageDiv.id = 'searchMessage';
                messageDiv.className = `search-message ${type}`;

                const mainContent = document.querySelector('.main-content');
                mainContent.insertBefore(messageDiv, mainContent.firstChild);
            }

            messageDiv.innerHTML = `
        <span>${text}</span>
        <button class="close-search-message" onclick="hideSearchMessage()">
            <i class="fas fa-times"></i>
        </button>
    `;

            messageDiv.classList.add('show');
        }

        function hideSearchMessage() {
            const messageDiv = document.getElementById('searchMessage');
            if (messageDiv) {
                messageDiv.classList.remove('show');
                setTimeout(() => {
                    if (messageDiv.parentNode) {
                        messageDiv.parentNode.removeChild(messageDiv);
                    }
                }, 300);
            }
        }

        function addShowAllButton() {
            const existingButton = document.querySelector('.show-all-btn');
            if (existingButton) {
                existingButton.remove();
            }

            const showAllBtn = document.createElement('button');
            showAllBtn.className = 'btn btn-secondary show-all-btn';
            showAllBtn.innerHTML = '<i class="fas fa-eye"></i> إظهار كل الفيديوهات';
            showAllBtn.onclick = clearSearch;

            const videoGrid = document.getElementById('videoGrid');
            videoGrid.parentNode.insertBefore(showAllBtn, videoGrid.nextSibling);
        }

        function getCategoryName(categoryId) {
            const category = categories.find(cat => cat.id === categoryId);
            return category ? category.name : '';
        }

        function setupSearchAutoComplete() {
            const searchInput = document.querySelector('.search-box input');
            let timeoutId;

            searchInput.addEventListener('input', function(e) {
                clearTimeout(timeoutId);

                const searchTerm = e.target.value.trim();

                if (searchTerm.length < 2) {
                    hideSearchSuggestions();
                    return;
                }

                timeoutId = setTimeout(() => {
                    showSearchSuggestions(searchTerm);
                }, 500);
            });

            searchInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    searchVideos();
                }
            });

            searchInput.addEventListener('blur', function() {
                setTimeout(hideSearchSuggestions, 200);
            });
        }

        function showSearchSuggestions(searchTerm) {
            const suggestions = getSearchSuggestions(searchTerm);

            if (suggestions.length === 0) {
                hideSearchSuggestions();
                return;
            }

            let suggestionsDiv = document.getElementById('searchSuggestions');

            if (!suggestionsDiv) {
                suggestionsDiv = document.createElement('div');
                suggestionsDiv.id = 'searchSuggestions';
                suggestionsDiv.className = 'search-suggestions-dropdown';

                const searchContainer = document.querySelector('.search-container');
                searchContainer.appendChild(suggestionsDiv);
            }

            suggestionsDiv.innerHTML = suggestions.map(suggestion => `
        <div class="suggestion-item" onclick="selectSuggestion('${suggestion}')">
            <i class="fas fa-search"></i>
            <span>${suggestion}</span>
        </div>
    `).join('');

            suggestionsDiv.classList.add('show');
        }

        function hideSearchSuggestions() {
            const suggestionsDiv = document.getElementById('searchSuggestions');
            if (suggestionsDiv) {
                suggestionsDiv.classList.remove('show');
            }
        }

        function getSearchSuggestions(searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const suggestions = new Set();

            videos.forEach(video => {
                if (video.title && video.title.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.title);
                }
            });

            videos.forEach(video => {
                if (video.userName && video.userName.toLowerCase().includes(searchLower)) {
                    suggestions.add(video.userName);
                }
            });

            categories.forEach(category => {
                if (category.name.toLowerCase().includes(searchLower)) {
                    suggestions.add(category.name);
                }
            });

            return Array.from(suggestions).slice(0, 5); // الحد الأقصى 5 اقتراحات
        }

        function selectSuggestion(suggestion) {
            const searchInput = document.querySelector('.search-box input');
            searchInput.value = suggestion;
            hideSearchSuggestions();
            searchVideos();
        }

        function searchInCurrentCategory(searchTerm) {
            const activeCategory = document.querySelector('.category-btn.active');
            let categoryId = 'all';

            if (activeCategory && activeCategory.getAttribute('data-category-id')) {
                categoryId = activeCategory.getAttribute('data-category-id');
            }

            let filteredVideos = filterVideosBySearch(searchTerm);

            if (categoryId !== 'all') {
                filteredVideos = filteredVideos.filter(video => video.category === categoryId);
            }

            return filteredVideos;
        }

        function initializeSearch() {
            setupSearchAutoComplete();

            const searchBtn = document.querySelector('.search-btn');
            searchBtn.addEventListener('click', searchVideos);
        }

        document.addEventListener('DOMContentLoaded', function() {
            initializeSearch();
        });

        function isAdmin() {
            return currentUser && currentUser.uid === 'YOUR_ADMIN_UID'; // استبدل بمعرف المدير الفعلي
        }

     
       

        function getElementSafe(selector, context = document) {
            const element = context.querySelector(selector);
            if (!element) {
                console.warn(`⚠️ العنصر غير موجود: ${selector}`);
                return null;
            }
            return element;
        }

        function safeVideoLoading() {
            const videoGrid = getElementSafe('#videoGrid');
            if (!videoGrid) return;

            const loadingElement = document.createElement('div');
            loadingElement.textContent = 'جاري التحميل...';

            safeAppendChild(videoGrid, loadingElement);
        }
        async function checkUserRoles() {
            if (!currentUser) return [];

            try {
                const snapshot = await database.ref('userRoles/' + currentUser.uid).once('value');
                return snapshot.val() || [];
            } catch (error) {
                console.error('❌ خطأ في تحميل الأدوار:', error);
                return [];
            }
        }

        function isAdmin(userRoles = []) {
            return userRoles.includes('admin') || currentUser?.uid === '8kAqTJCIQ6aloY0NmumLk12vxNg1';
        }

        function canDeleteVideo(video, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === video.userId || isAdmin(userRoles);
        }

        function canDeleteComment(comment, userRoles = []) {
            if (!currentUser) return false;
            return currentUser.uid === comment.userId || isAdmin(userRoles);
        }
async function toggleLike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول للإعجاب', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const userLikedRef = database.ref('users/' + currentUser.uid + '/likedVideos');

    const isLiked = userLikedVideos.includes(videoId);
    const likeBtn = document.getElementById('likeBtn');
    const likeCountEl = document.getElementById('likeCount');

    if (isLiked) {
        // إلغاء الإعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = Math.max(0, (v.likes || 0) - 1);
            return v;
        });
        await userLikedRef.transaction(list => {
            if (Array.isArray(list)) {
                const i = list.indexOf(videoId);
                if (i > -1) list.splice(i, 1);
            }
            return list || [];
        });
        const i = userLikedVideos.indexOf(videoId);
        if (i > -1) userLikedVideos.splice(i, 1);
        likeBtn.classList.remove('active');
        likeBtn.querySelector('i').className = 'far fa-thumbs-up';
    } else {
        // إعجاب
        await videoRef.transaction(v => {
            if (v) v.likes = (v.likes || 0) + 1;
            return v;
        });
        await userLikedRef.transaction(list => {
            if (!Array.isArray(list)) list = [];
            if (!list.includes(videoId)) list.push(videoId);
            return list;
        });
        if (!userLikedVideos.includes(videoId)) userLikedVideos.push(videoId);
        likeBtn.classList.add('active');
        likeBtn.querySelector('i').className = 'fas fa-thumbs-up';

        // إشعار لصاحب الفيديو
        if (currentPlayingVideo.userId && currentPlayingVideo.userId !== currentUser.uid) {
            sendNotification(currentPlayingVideo.userId, 'like',
                `${currentUser.displayName} أعجب بفيديو "${currentPlayingVideo.title}"`,
                videoId);
        }
    }

    // تحديث العداد محلياً
    const fresh = videos.find(v => v.id === videoId);
    if (fresh) {
        const currentLikes = (fresh.likes || 0);
        likeCountEl.textContent = currentLikes;
        // بما أن transaction عدّلها، نحدّث مرة أخرى من قاعدة البيانات
        const snap = await videoRef.once('value');
        const newLikes = snap.val()?.likes || 0;
        likeCountEl.textContent = newLikes;
        fresh.likes = newLikes;
        if (currentPlayingVideo.id === videoId) currentPlayingVideo.likes = newLikes;
    }
}

async function toggleDislike() {
    if (!currentUser) { showGlobalMessage('يجب تسجيل الدخول', 'error'); return; }
    if (!currentPlayingVideo) return;

    const videoId = currentPlayingVideo.id;
    const videoRef = database.ref('videos/' + videoId);
    const dislikeBtn = document.getElementById('dislikeBtn');
    const dislikeCountEl = document.getElementById('dislikeCount');

    const snap = await videoRef.once('value');
    const video = snap.val() || {};
    const dislikesBy = video.dislikesBy || {};
    const alreadyDisliked = !!dislikesBy[currentUser.uid];

    await videoRef.transaction(v => {
        if (!v) return v;
        v.dislikesBy = v.dislikesBy || {};
        if (alreadyDisliked) {
            delete v.dislikesBy[currentUser.uid];
            v.dislikes = Math.max(0, (v.dislikes || 0) - 1);
        } else {
            v.dislikesBy[currentUser.uid] = true;
            v.dislikes = (v.dislikes || 0) + 1;
        }
        return v;
    });

    const newSnap = await videoRef.once('value');
    const newDislikes = newSnap.val()?.dislikes || 0;
    dislikeCountEl.textContent = newDislikes;
    dislikeBtn.classList.toggle('active', !alreadyDisliked);
    dislikeBtn.querySelector('i').className = alreadyDisliked ? 'far fa-thumbs-down' : 'fas fa-thumbs-down';
}

// 2. للهاتف والتابلت (تشغيل البطاقة الظاهرة في منتصف الشاشة أثناء التمرير)
let mobileScrollTimer = null;
function handleMobileScrollPreview() {
    if (!window.matchMedia('(hover: none)').matches) return;

    clearTimeout(mobileScrollTimer);
    mobileScrollTimer = setTimeout(() => {
        const cards = document.querySelectorAll('.video-card, .suggested-video');
        if (!cards.length) return;

        const screenCenter = window.innerHeight / 2;
        let closestCard = null;
        let minDistance = Infinity;

        cards.forEach(card => {
            const rect = card.getBoundingClientRect();
            // التأكد أن البطاقة مرئية داخل الشاشة
            if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
                const cardCenter = rect.top + rect.height / 2;
                const distance = Math.abs(screenCenter - cardCenter);
                if (distance < minDistance) {
                    minDistance = distance;
                    closestCard = card;
                }
            }
        });

        if (closestCard) {
            startCardPreview(closestCard, 150);
        }
    }, 250); // ينتظر توقف التمرير لربع ثانية ثم يشغّل الفيديو الأوسط
}

window.addEventListener('scroll', handleMobileScrollPreview, { passive: true });
window.addEventListener('load', handleMobileScrollPreview);

// ========== دوال الترند ==========
 function showTrending() {
    closeSidebar();
    showPage('trending-page');
    loadTrendingVideos('views');
}

function showSubscriptions() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض الاشتراكات', 'error');
        return;
    }

    closeSidebar();
    showPage('subscriptions-page');
    loadSubscriptionsContent();
}



function loadTrendingVideos(filterType = 'views') {
    const trendingVideoGrid = document.getElementById('trendingVideoGrid');
    if (!trendingVideoGrid) return;
    
    trendingVideoGrid.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري تحميل الفيديوهات...</p></div>';
    
    // تحديث أزرار التصفية
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-filter') === filterType) {
            btn.classList.add('active');
        }
    });
    
    // نسخ مصفوفة الفيديوهات
    let trendingVideos = [...videos];
    
    // ترتيب حسب التصفية
    switch(filterType) {
        case 'views':
            trendingVideos.sort((a, b) => (b.views || 0) - (a.views || 0));
            break;
        case 'likes':
            trendingVideos.sort((a, b) => (b.likes || 0) - (a.likes || 0));
            break;
        case 'comments':
            trendingVideos.sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0));
            break;
    }
    
    // عرض النتائج
    setTimeout(() => {
        trendingVideoGrid.innerHTML = '';
        
        if (trendingVideos.length === 0) {
            trendingVideoGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-fire" style="color: #ccc; font-size: 48px; margin-bottom: 20px;"></i>
                    <h3>لا توجد فيديوهات شائعة</h3>
                    <p>لا توجد فيديوهات متاحة للعرض حالياً</p>
                </div>
            `;
            return;
        }
        
        trendingVideos.slice(0, 20).forEach((video, index) => {
            const videoCard = createTrendingVideoCard(video, filterType, index + 1);
            trendingVideoGrid.appendChild(videoCard);
        });
    }, 800);
}

function createTrendingVideoCard(video, filterType, rank) {
    const videoCard = document.createElement('div');
    videoCard.className = 'video-card trending-card';
    videoCard.setAttribute('data-video-id', video.id);
    
    let filterValue, filterIcon;
    switch(filterType) {
        case 'views':
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
            break;
        case 'likes':
            filterValue = formatViews(video.likes || 0);
            filterIcon = 'thumbs-up';
            break;
        case 'comments':
            filterValue = formatViews(video.commentsCount || 0);
            filterIcon = 'comments';
            break;
        default:
            filterValue = formatViews(video.views || 0);
            filterIcon = 'eye';
    }

    // تحديد صورة صاحب القناة لكل مستخدم على حدة
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' ? currentUser : null);
    const isOwner = activeUser && video.userId && (activeUser.uid === video.userId);
    const headerImg = document.getElementById('headerAvatarImage');
    const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
        ? headerImg.src 
        : null;

    const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
    const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

    const channelAvatarHtml = channelAvatarUrl
        ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
        : channelLetter;

    const defaultThumb = 'https://placehold.co';
    
    videoCard.innerHTML = `
        <div class="trending-badge">#${rank}</div>
        <div class="video-thumbnail">
            <img src="${video.thumbnail || defaultThumb}" 
                 alt="${video.title || 'فيديو'}"
                 onerror="this.onerror=null; this.src='${defaultThumb}';">
                <div class="suggested-duration">${video.duration || '--:--'}</div>

        </div>
        <div class="video-info">
            <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
            <div class="video-details">
                <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                <div class="channel-name">${video.userName || 'مستخدم'}</div>
                <div class="video-meta">
                    <span><i class="fas fa-${filterIcon}"></i> ${filterValue}</span>
                    <span>•</span>
                    <span>${formatViews(video.views || 0)} 👁</span>
                </div>
            </div>
        </div>
    `;
    
    videoCard.addEventListener('click', () => {
        playVideo(video.id);
    });
    
    return videoCard;
}

function formatViews(num) {
    const views = parseInt(num) || 0;
    if (views >= 1000000) {
        return (views / 1000000).toFixed(1).replace('.0', '') + 'M'; // أو 'م' للعربية
    } else if (views >= 1000) {
        return (views / 1000).toFixed(1).replace('.0', '') + 'K'; // أو 'ك' للعربية
    }
    return views.toString();
}

function formatDate(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return ''; // حماية إضافية في حال كان التاريخ تالفاً

    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    
    if (diffDay > 7) {
        return date.toLocaleDateString('en-US');
    } else if (diffDay > 0) {
        return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    } else if (diffHour > 0) {
        return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`;
    } else if (diffMin > 0) {
        return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`;
    } else {
        return 'Just now';
    }
}  



function filterTrending(filterType) {
    loadTrendingVideos(filterType);
}

function filterTrendingByTime(timeRange) {
    const timeText = getTimeRangeText(timeRange);
    showGlobalMessage(`تم تطبيق التصفية للفترة: ${timeText}`, 'info');
    loadTrendingVideos('views');
}

function getTimeRangeText(timeRange) {
    const ranges = {
        'alltime': 'كل الوقت',
        'today': 'اليوم',
        'week': 'هذا الأسبوع',
        'month': 'هذا الشهر'
    };
    
    return ranges[timeRange] || timeRange;
}


async function loadSubscriptionsContent() {
    const activeUser =
        (typeof auth !== 'undefined' && auth.currentUser) ||
        (typeof currentUser !== 'undefined' ? currentUser : null);

    if (!activeUser || !activeUser.uid) return;

    const channelsContainer = document.getElementById('subscriptionsChannels');
    const countEl = document.getElementById('subscriptionsCount');
    const videosCountEl = document.getElementById('subscriptionsVideos');

    if (!channelsContainer) return;

    // التحقق من روابط الصور
    const validAvatar = (...values) => {
        for (const value of values) {
            if (
                typeof value === 'string' &&
                value.trim() !== '' &&
                value.trim() !== 'null' &&
                value.trim() !== 'undefined'
            ) {
                return value.trim();
            }
        }
        return '';
    };

    // عرض صورة القناة
    const setAvatar = (element, imageUrl, fallback) => {
        if (!element) return;

        element.replaceChildren();
        element.style.backgroundImage = 'none';

        if (!imageUrl) {
            element.textContent = fallback;
            return;
        }

        const img = document.createElement('img');

        img.src = imageUrl;
        img.alt = 'صورة القناة';

        Object.assign(img.style, {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: '50%',
            display: 'block'
        });

        img.onerror = () => {
            img.remove();
            element.textContent = fallback;
        };

        element.appendChild(img);
    };

    // حالة التحميل
    channelsContainer.innerHTML = `
        <div class="loading" style="text-align:center;padding:40px;">
            <div class="spinner"></div>
            <p style="margin-top:12px;color:var(--text-secondary,#aaa);">
                جاري تحميل القنوات...
            </p>
        </div>
    `;

    try {

        // 1. جلب الاشتراكات الخاصة بالمستخدم الحالي
        const snapshot = await database
            .ref(`users/${activeUser.uid}/subscriptions`)
            .once('value');

        const rawSubs = snapshot.val();
        let channelList = [];

        // دعم المصفوفة والكائن
        if (Array.isArray(rawSubs)) {

            channelList = rawSubs
                .filter(item => item !== null && item !== undefined)
                .map(item => {

                    if (typeof item === 'object') {
                        return {
                            ...item,
                            id: item.id || item.channelId
                        };
                    }

                    return { id: String(item) };
                });

        } else if (rawSubs && typeof rawSubs === 'object') {

            channelList = Object.entries(rawSubs)
                .filter(([key, value]) =>
                    value !== false &&
                    value !== null &&
                    value !== undefined
                )
                .map(([key, value]) => {

                    if (typeof value === 'object') {
                        return {
                            ...value,
                            id: value.id || value.channelId || key
                        };
                    }

                    return { id: key };
                });
        }

        // إزالة المعرفات الفارغة والمكررة
        const uniqueChannels = new Map();

        channelList.forEach(sub => {
            if (sub.id === null || sub.id === undefined) return;

            const id = String(sub.id).trim();

            if (id) {
                uniqueChannels.set(id, {
                    ...sub,
                    id
                });
            }
        });

        channelList = [...uniqueChannels.values()];

        if (countEl) {
            countEl.textContent = channelList.length;
        }

        // لا توجد اشتراكات
        if (channelList.length === 0) {

            if (videosCountEl) {
                videosCountEl.textContent = '0';
            }

            channelsContainer.innerHTML = `
                <div class="empty-state"
                     style="text-align:center;padding:50px 20px;">

                    <i class="fas fa-users"
                       style="font-size:48px;margin-bottom:16px;opacity:.3;color:#ff6b6b;">
                    </i>

                    <h3 style="margin-bottom:8px;">
                        لا توجد اشتراكات حالياً
                    </h3>

                    <p style="color:var(--text-secondary,#aaa);margin-bottom:20px;">
                        اشترك في القنوات لتظهر هنا وتتابع أحدث فيديوهاتها
                    </p>

                    <button class="filter-btn active"
                            onclick="showPage('home-page')">
                        <i class="fas fa-video"></i>
                        استكشاف الفيديوهات
                    </button>
                </div>
            `;

            return;
        }

        // 2. الحصول على قائمة الفيديوهات
        const videoList =
            typeof videos !== 'undefined' && Array.isArray(videos)
                ? videos
                : [];

        const channelIds = channelList.map(c => String(c.id));

        const totalSubVideos = videoList.filter(video =>
            channelIds.includes(String(video.userId))
        ).length;

        if (videosCountEl) {
            videosCountEl.textContent = totalSubVideos;
        }

        // 3. جلب الملفات العامة لجميع القنوات
        console.log('🚀 جاري تحميل ملفات القنوات العامة...');

        const profileResults = await Promise.all(
            channelList.map(async sub => {

                const channelId = String(sub.id);

                try {
                    const profileSnapshot = await database
                        .ref(`publicProfiles/${channelId}`)
                        .once('value');

                    return {
                        id: channelId,
                        profile: profileSnapshot.val() || {}
                    };

                } catch (error) {

                    console.warn(
                        'تعذر تحميل الملف العام للقناة:',
                        channelId,
                        error
                    );

                    return {
                        id: channelId,
                        profile: {}
                    };
                }
            })
        );

        const publicProfiles = new Map(
            profileResults.map(item => [
                item.id,
                item.profile
            ])
        );

        console.log(
            '✅ تم تحميل الملفات العامة:',
            profileResults.length
        );

        // 4. تنظيف القائمة القديمة
        channelsContainer.innerHTML = '';

        // صورة الحساب الحالي من الهيدر
        const headerImg = document.getElementById('headerAvatarImage');

        const headerAvatar =
            headerImg &&
            headerImg.src &&
            headerImg.src !== window.location.href &&
            headerImg.style.display !== 'none'
                ? headerImg.src
                : '';

        // 5. إنشاء بطاقات القنوات
        channelList.forEach(sub => {

            const channelId = String(sub.id);

            const isMyChannel =
                channelId === String(activeUser.uid);

            // بيانات الملف العام
            const publicProfile =
                publicProfiles.get(channelId) || {};

            // جميع فيديوهات هذه القناة
            const channelVideos = videoList.filter(video =>
                String(video.userId) === channelId
            );

            // البحث عن بيانات اسم القناة
            const sampleVideo =
                channelVideos.find(video => video.userName) ||
                channelVideos[0] ||
                null;

            // البحث عن فيديو يحتوي على صورة القناة
            const videoWithAvatar = channelVideos.find(video =>
                validAvatar(
                    video.userAvatar,
                    video.channelAvatar,
                    video.avatar,
                    video.photoURL,
                    video.photoUrl,
                    video.profileImage
                )
            );

            const channelVideosCount = channelVideos.length;

            // اسم القناة
            const channelName = validAvatar(
                publicProfile.displayName,
                publicProfile.name,
                sub.name,
                sub.channelName,
                sampleVideo?.userName,
                isMyChannel
                    ? activeUser.displayName
                    : ''
            ) || 'قناة مشترك بها';

            // صورة الحساب الحالي
            const ownAvatar = isMyChannel
                ? validAvatar(
                    activeUser.photoURL,
                    activeUser.photoUrl,
                    activeUser.avatar,
                    activeUser.userAvatar,
                    activeUser.profileImage,
                    headerAvatar
                )
                : '';

            // صورة القناة من المصادر المختلفة
            const avatarUrl = validAvatar(

                // المصدر الأساسي: الملف العام في Firebase
                publicProfile.avatar,
                publicProfile.photoURL,
                publicProfile.photoUrl,
                publicProfile.userAvatar,
                publicProfile.channelAvatar,

                // بيانات الاشتراك
                sub.avatar,
                sub.photoURL,
                sub.photoUrl,
                sub.userAvatar,
                sub.channelAvatar,
                sub.profileImage,
                sub.avatarUrl,

                // بيانات فيديوهات القناة
                videoWithAvatar?.userAvatar,
                videoWithAvatar?.channelAvatar,
                videoWithAvatar?.avatar,
                videoWithAvatar?.photoURL,
                videoWithAvatar?.photoUrl,
                videoWithAvatar?.profileImage,

                // صورة حسابك إذا كانت القناة قناتك
                ownAvatar
            );

            const fallbackLetter =
                channelName.charAt(0).toUpperCase() || 'ا';

            // إنشاء البطاقة
            const channelElement = document.createElement('div');

            channelElement.className = 'channel-item';

            channelElement.onclick = () => {
                showGlobalMessage(
                    `عرض قناة: ${channelName}`,
                    'info'
                );
            };

            // عنصر صورة القناة
            const avatarElement = document.createElement('div');

            avatarElement.className = 'channel-avatar-circle';
            avatarElement.dataset.userId = channelId;

            setAvatar(
                avatarElement,
                avatarUrl,
                fallbackLetter
            );

            // معلومات القناة
            const infoElement = document.createElement('div');

            infoElement.className = 'channel-info-text';

            const nameElement = document.createElement('h4');
            nameElement.textContent = channelName;

            const countElement = document.createElement('p');
            countElement.textContent =
                `${channelVideosCount} فيديو`;

            infoElement.appendChild(nameElement);
            infoElement.appendChild(countElement);

            // زر إلغاء الاشتراك
            const unsubscribeBtn = document.createElement('button');

            unsubscribeBtn.className = 'unsubscribe-btn';

            unsubscribeBtn.innerHTML = `
                <i class="fas fa-user-minus"></i>
                إلغاء الاشتراك
            `;

            unsubscribeBtn.onclick = event => {
                event.stopPropagation();
                toggleSubscribe(channelId);
            };

            // تجميع البطاقة
            channelElement.appendChild(avatarElement);
            channelElement.appendChild(infoElement);
            channelElement.appendChild(unsubscribeBtn);

            channelsContainer.appendChild(channelElement);

            // مزامنة صور القناة الأخرى الموجودة في الصفحة
            if (avatarUrl) {

                document.querySelectorAll(
                    '.channel-avatar-circle[data-user-id]'
                ).forEach(element => {

                    if (
                        String(element.dataset.userId) === channelId &&
                        element !== avatarElement
                    ) {
                        setAvatar(
                            element,
                            avatarUrl,
                            fallbackLetter
                        );
                    }
                });
            }

            // سجل تشخيصي لكل قناة
            console.log(
                `📺 ${channelName}`,
                {
                    channelId,
                    avatar: avatarUrl || 'لا توجد صورة',
                    source: publicProfile.avatar
                        ? 'publicProfiles'
                        : avatarUrl
                            ? 'مصدر احتياطي'
                            : 'بدون صورة',
                    videos: channelVideosCount
                }
            );
        });

        console.log('✅ اكتمل تحميل الاشتراكات وصور القنوات');

    } catch (error) {

        console.error(
            '❌ خطأ في تحميل الاشتراكات:',
            error
        );

        channelsContainer.innerHTML = `
            <div class="empty-state"
                 style="text-align:center;padding:40px;">

                <i class="fas fa-exclamation-triangle"
                   style="font-size:42px;margin-bottom:12px;color:#ff6b6b;">
                </i>

                <h3>تعذر تحميل الاشتراكات</h3>

                <p style="color:var(--text-secondary,#aaa);">
                    تحقق من الاتصال وقواعد صلاحيات Firebase
                </p>
            </div>
        `;
    }
}


function toggleSubscribe(channelId) {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    if (!confirm('هل تريد إلغاء الاشتراك من هذه القناة؟')) return;

    const subsRef = database.ref(`users/${activeUser.uid}/subscriptions`);
    subsRef.once('value').then(snapshot => {
        const rawSubs = snapshot.val();

        if (Array.isArray(rawSubs)) {
            const updatedList = rawSubs.filter(item => {
                const id = typeof item === 'object' ? item.id : String(item);
                return id !== String(channelId);
            });
            return subsRef.set(updatedList);
        } else {
            return subsRef.child(channelId).remove();
        }
    }).then(() => {
        showGlobalMessage('تم إلغاء الاشتراك بنجاح', 'success');
        if (typeof userSubscriptions !== 'undefined' && Array.isArray(userSubscriptions)) {
            const idx = userSubscriptions.indexOf(channelId);
            if (idx > -1) userSubscriptions.splice(idx, 1);
        }
        loadSubscriptionsContent();
    }).catch(error => {
        console.error('خطأ في إلغاء الاشتراك:', error);
        showGlobalMessage('حدث خطأ أثناء إلغاء الاشتراك', 'error');
    });
}

 function showLibrary() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض المكتبة', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    
    // 1. إظهار صفحة المكتبة أولاً
    showPage('Maktaba-page');
    
    // 2. تحديث أرقام الإحصائيات
    loadLibraryStats();

    // 3. استدعاء دالتك لرسم المخطط البياني بعد ظهور الصفحة
    setTimeout(() => {
        if (typeof createViewsChart === 'function') {
            createViewsChart();
        }
    }, 100);
}


function loadLibraryStats() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    if (!activeUser) return;

    // 1. تصفية فيديوهات المستخدم الحالي فقط
    const myVideos = (typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];

    // 2. حساب المجاميع
    const totalVideos = myVideos.length;
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);
    const totalLikes = myVideos.reduce((sum, v) => sum + (Number(v.likes) || 0), 0);
    const totalComments = myVideos.reduce((sum, v) => sum + (Number(v.commentsCount) || 0), 0);

    // حساب متوسط المشاهدات والوقت التقديري (بافتراض متوسط 3 دقائق لكل 👁)
    const avgPerVideo = totalVideos > 0 ? Math.round(totalViews / totalVideos) : 0;
    const watchMinutes = totalViews * 3;
    // حساب الأرباح التقديرية (مثلاً 1.50$ لكل 1000 👁)
    const earnings = ((totalViews / 1000) * 1.5).toFixed(2);

    // 3. تحديث الأرقام في الواجهة
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setVal('totalViews', totalViews.toLocaleString());
    setVal('totalLikes', totalLikes.toLocaleString());
    setVal('totalComments', totalComments.toLocaleString());
    setVal('totalVideos', totalVideos.toLocaleString());
    setVal('watchMinutes', watchMinutes.toLocaleString());
    setVal('avgPerVideo', avgPerVideo.toLocaleString());
    setVal('currentEarnings', `$${earnings}`);

    // 4. رسم المخطط البياني لآخر 7 أيام (إذا كانت مكتبة Chart.js محملة في الصفحة)
    renderLibraryChart(totalViews);
}

let libraryChartInstance = null;
function renderLibraryChart(totalViews) {
    const canvas = document.getElementById('viewsChart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (libraryChartInstance) {
        libraryChartInstance.destroy();
    }

    const days = ['قبل 6 أيام', 'قبل 5 أيام', 'قبل 4 أيام', 'قبل 3 أيام', 'قبل يومين', 'أمس', 'اليوم'];
    const base = Math.max(1, Math.floor(totalViews / 7));
    const dataPoints = [
        Math.round(base * 0.6),
        Math.round(base * 0.8),
        Math.round(base * 0.7),
        Math.round(base * 1.1),
        Math.round(base * 0.9),
        Math.round(base * 1.3),
        Math.max(0, totalViews - Math.round(base * 5.4))
    ];

    libraryChartInstance = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels: days,
            datasets: [{
                label: 'المشاهدات',
                data: dataPoints,
                borderColor: '#ff6b6b',
                backgroundColor: 'rgba(255, 107, 107, 0.15)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#ff6b6b'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' } },
                x: { grid: { display: false } }
            }
        }
    });
}


let viewsChartInstance = null;

function createViewsChart() {
    const ctx = document.getElementById('viewsChart');
    if (!ctx) return;

    const canvas = ctx.getContext('2d');
    if (!canvas) return;

    // 1. تدمير الرسم البياني السابق إذا كان موجوداً لتجنب التداخل
    if (viewsChartInstance) {
        viewsChartInstance.destroy();
        viewsChartInstance = null;
    }

    // 2. جلب مشاهدات فيديوهات المستخدم الحالي
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : currentUser;
    const myVideos = (activeUser && typeof videos !== 'undefined' && Array.isArray(videos))
        ? videos.filter(v => v.userId === activeUser.uid)
        : [];
    const totalViews = myVideos.reduce((sum, v) => sum + (Number(v.views) || 0), 0);

    // 3. تجهيز أيام الأسبوع وبيانات المشاهدات
    const labels = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
    const avgDaily = Math.floor(totalViews / 7);
    const data = totalViews > 0
        ? [
            Math.round(avgDaily * 0.5),
            Math.round(avgDaily * 0.8),
            Math.round(avgDaily * 0.7),
            Math.round(avgDaily * 1.2),
            Math.round(avgDaily * 0.9),
            Math.round(avgDaily * 1.4),
            totalViews
          ]
        : [0, 0, 0, 0, 0, 0, 0];

    // 4. إنشاء الرسم البياني عبر مكتبة Chart.js
    try {
        viewsChartInstance = new Chart(canvas, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'المشاهدات',
                    data: data,
                    borderColor: '#ff6b6b',
                    backgroundColor: 'rgba(255, 107, 107, 0.15)',
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#ff6b6b',
                    pointBorderColor: '#fff',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        rtl: true,
                        callbacks: {
                            label: function(context) {
                                const val = context.parsed.y || 0;
                                return `المشاهدات: ${typeof formatViews === 'function' ? formatViews(val) : val}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#aaa'
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.06)'
                        },
                        ticks: {
                            color: '#aaa',
                            callback: function(value) {
                                return typeof formatViews === 'function' ? formatViews(value) : value;
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('❌ خطأ في إنشاء الرسم البياني:', error);
    }
}
// 1. فتح صفحة السجل
// ========== دوال صفحة السجل ==========
function showHistory() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض سجل ال👁', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('history-page');
    loadHistoryContent();
}

function loadHistoryContent() {
    if (!currentUser) return;

    const historyGrid = document.getElementById('historyVideoGrid');
    if (!historyGrid) return;

    historyGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل سجل المشاهدة...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/history`).orderByChild('watchedAt').once('value')
        .then(snapshot => {
            historyGrid.innerHTML = '';
            const historyData = snapshot.val();

            if (!historyData) {
                historyGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-history"></i>
                        <h3>سجل المشاهدة فارغ</h3>
                        <p>الفيديوهات التي تشاهدها ستظهر هنا تلقائياً</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const historyItems = Object.entries(historyData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { watchedAt: info }) }))
                .sort((a, b) => (b.watchedAt || 0) - (a.watchedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            historyItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                             <div class="suggested-duration">${video.duration || '--:--'}</div>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span><i class="fas fa-clock"></i> تمت المشاهدة ${typeof formatDate === 'function' ? formatDate(item.watchedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                historyGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل السجل:', error);
            historyGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل السجل</p></div>`;
        });
}


function clearWatchHistory() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح سجل ال👁 بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/history`).remove()
        .then(() => {
            showGlobalMessage('تم مسح سجل ال👁 بنجاح', 'success');
            loadHistoryContent();
        })
        .catch(error => {
            console.error('خطأ في مسح السجل:', error);
            showGlobalMessage('تعذر مسح السجل', 'error');
        });
}

// ========== دوال صفحة ال👁 لاحقاً ==========
function showWatchLater() {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لعرض قائمة ال👁 لاحقاً', 'error');
        return;
    }

    if (typeof closeSidebar === 'function') closeSidebar();
    showPage('watch-later-page');
    loadWatchLaterContent();
}

function loadWatchLaterContent() {
    if (!currentUser) return;

    const watchLaterGrid = document.getElementById('watchLaterVideoGrid');
    if (!watchLaterGrid) return;

    watchLaterGrid.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>جاري تحميل قائمة المشاهدة لاحقاً...</p>
        </div>
    `;

    database.ref(`users/${currentUser.uid}/watchLater`).orderByChild('addedAt').once('value')
        .then(snapshot => {
            watchLaterGrid.innerHTML = '';
            const savedData = snapshot.val();

            if (!savedData) {
                watchLaterGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-clock"></i>
                        <h3>لا توجد فيديوهات محفوظة</h3>
                        <p>احفظ الفيديوهات التي تريد مشاهدتها لاحقاً لتجدها هنا</p>
                        <button class="filter-btn active" onclick="showPage('home-page')">
                            <i class="fas fa-video"></i> تصفح الفيديوهات
                        </button>
                    </div>
                `;
                return;
            }

            const savedItems = Object.entries(savedData)
                .map(([videoId, info]) => ({ videoId, ...(typeof info === 'object' ? info : { addedAt: info }) }))
                .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));

            const headerImg = document.getElementById('headerAvatarImage');
            const myAvatarUrl = (headerImg && headerImg.src && headerImg.src !== window.location.href && headerImg.style.display !== 'none') 
                ? headerImg.src 
                : null;
            const defaultThumb = 'https://placehold.co';

            savedItems.forEach(item => {
                const video = (typeof videos !== 'undefined' && Array.isArray(videos))
                    ? videos.find(v => v.id === item.videoId)
                    : null;

                if (!video) return;

                // تحديد صورة صاحب القناة (من بيانات الفيديو أو صورتك إذا كان الفيديو لك)
                const isOwner = currentUser && video.userId && (currentUser.uid === video.userId);
                const channelAvatarUrl = video.userAvatar || video.channelAvatar || (isOwner ? myAvatarUrl : null);
                const channelLetter = video.userName ? video.userName.charAt(0).toUpperCase() : 'U';

                const channelAvatarHtml = channelAvatarUrl
                    ? `<img src="${channelAvatarUrl}" alt="${video.userName || 'مستخدم'}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block;">`
                    : channelLetter;

                const card = document.createElement('div');
                card.className = 'video-card';
                card.setAttribute('data-video-id', video.id);
                card.onclick = () => playVideo(video.id);

                card.innerHTML = `
                    <div class="video-thumbnail">
                        <img src="${video.thumbnail || defaultThumb}" 
                             alt="${video.title || 'فيديو'}"
                             onerror="this.onerror=null; this.src='${defaultThumb}';">
                        <button class="remove-watch-later-btn" onclick="event.stopPropagation(); toggleWatchLater('${video.id}')" title="إزالة من القائمة">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="video-info">
                        <div class="channel-avatar" data-user-id="${video.userId || ''}">${channelAvatarHtml}</div>
                        <div class="video-details">
                            <h3 class="video-title">${video.title || 'بدون عنوان'}</h3>
                            <div class="channel-name">${video.userName || 'مستخدم'}</div>
                            <div class="video-meta">
                                <span>${formatViews(video.views || 0)} 👁</span>
                                <span>•</span>
                                <span>أُضيف ${typeof formatDate === 'function' ? formatDate(item.addedAt) : ''}</span>
                            </div>
                        </div>
                    </div>
                `;

                watchLaterGrid.appendChild(card);
            });
        })
        .catch(error => {
            console.error('خطأ في تحميل المشاهدة لاحقاً:', error);
            watchLaterGrid.innerHTML = `<div class="empty-state"><p>حدث خطأ أثناء تحميل القائمة</p></div>`;
        });
}

function toggleWatchLater(videoId) {
    if (!currentUser) {
        showGlobalMessage('يجب تسجيل الدخول لحفظ الفيديوهات', 'error');
        return;
    }

    const itemRef = database.ref(`users/${currentUser.uid}/watchLater/${videoId}`);
    itemRef.once('value').then(snapshot => {
        if (snapshot.exists()) {
            return itemRef.remove().then(() => {
                showGlobalMessage('تمت الإزالة من ال👁 لاحقاً', 'info');
                const wlPage = document.getElementById('watch-later-page');
                if (wlPage && wlPage.classList.contains('active')) {
                    loadWatchLaterContent();
                }
            });
        } else {
            return itemRef.set({ addedAt: Date.now() }).then(() => {
                showGlobalMessage('تم الحفظ في ال👁 لاحقاً', 'success');
            });
        }
    }).catch(error => {
        console.error('خطأ في تحديث ال👁 لاحقاً:', error);
    });
}

function clearWatchLater() {
    if (!currentUser) return;

    if (!confirm('هل أنت متأكد من مسح قائمة ال👁 لاحقاً بالكامل؟')) return;

    database.ref(`users/${currentUser.uid}/watchLater`).remove()
        .then(() => {
            showGlobalMessage('تم مسح القائمة بنجاح', 'success');
            loadWatchLaterContent();
        })
        .catch(error => {
            console.error('خطأ في مسح القائمة:', error);
            showGlobalMessage('تعذر مسح القائمة', 'error');
        });
}


// البحث عن أول رابط صورة صالح
function getValidAvatarUrl(...values) {
    for (const value of values) {
        if (
            typeof value === 'string' &&
            value.trim() &&
            value.trim() !== 'null' &&
            value.trim() !== 'undefined'
        ) {
            return value.trim();
        }
    }

    return '';
}

// إنشاء صورة القناة أو تحديثها
function renderChannelAvatar(element, imageUrl, fallbackLetter = 'ا') {
    if (!element) return;

    element.replaceChildren();
    element.style.backgroundImage = 'none';

    if (!imageUrl) {
        element.textContent = fallbackLetter;
        return;
    }

    const img = document.createElement('img');

    img.src = imageUrl;
    img.alt = 'صورة القناة';

    Object.assign(img.style, {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: '50%',
        display: 'block'
    });

    img.onerror = () => {
        img.remove();
        element.textContent = fallbackLetter;
    };

    element.appendChild(img);
}

// تحديث جميع صور قناة معينة في الصفحة
function syncChannelAvatar(userId, imageUrl, fallbackLetter = 'ا') {
    if (!userId || !imageUrl) return;

    document.querySelectorAll('.channel-avatar-circle[data-user-id]')
        .forEach(element => {
            if (String(element.dataset.userId) === String(userId)) {
                renderChannelAvatar(element, imageUrl, fallbackLetter);
            }
        });
}

// استخراج صورة القناة من جميع المصادر المتاحة
function getChannelAvatarUrl(sub, channelId, activeUser) {
    const channelVideos = Array.isArray(videos)
        ? videos.filter(v => String(v.userId) === String(channelId))
        : [];

    // ابحث عن فيديو يحتوي فعلياً على صورة، وليس أول فيديو فقط
    const videoWithAvatar = channelVideos.find(v =>
        getValidAvatarUrl(
            v.userAvatar,
            v.channelAvatar,
            v.avatar,
            v.photoURL,
            v.photoUrl,
            v.profileImage
        )
    );

    const isMyChannel =
        activeUser && String(channelId) === String(activeUser.uid);

    const headerImg = document.getElementById('headerAvatarImage');

    const myHeaderAvatar = headerImg &&
        headerImg.src &&
        headerImg.src !== window.location.href &&
        headerImg.style.display !== 'none'
            ? headerImg.src
            : '';

    return getValidAvatarUrl(
        // بيانات الاشتراك
        sub.avatar,
        sub.photoURL,
        sub.photoUrl,
        sub.userAvatar,
        sub.channelAvatar,
        sub.profileImage,
        sub.avatarUrl,

        // بيانات فيديوهات القناة
        videoWithAvatar?.userAvatar,
        videoWithAvatar?.channelAvatar,
        videoWithAvatar?.avatar,
        videoWithAvatar?.photoURL,
        videoWithAvatar?.photoUrl,
        videoWithAvatar?.profileImage,

        // بيانات المستخدم الحالي فقط
        isMyChannel ? myHeaderAvatar : '',
        isMyChannel ? activeUser.photoURL : '',
        isMyChannel ? activeUser.photoUrl : '',
        isMyChannel ? activeUser.avatar : ''
    );
}
//**************//
// youtube-durations.js
(function () {
  const _cache = new Map();
  let _started = false;

  function getCachedDuration(id) {
    if (_cache.has(id)) return _cache.get(id);
    try {
      const all = JSON.parse(localStorage.getItem('ytDurations') || '{}');
      if (all[id]) { _cache.set(id, all[id]); return all[id]; }
    } catch (_) {}
    return null;
  }

  function setCachedDuration(id, v) {
    _cache.set(id, v);
    try {
      const all = JSON.parse(localStorage.getItem('ytDurations') || '{}');
      all[id] = v;
      localStorage.setItem('ytDurations', JSON.stringify(all));
    } catch (_) {}
  }

  function getYoutubeId(card) {
    return card.dataset.youtubeId || card.dataset.videoId || null;
  }

  function setCardDuration(card, fmt) {
    const el = card.querySelector('.suggested-duration');
    if (!el || el.textContent.trim() === fmt) return;
    el.textContent = fmt;
    el.dataset.durationLoaded = '1';
  }

  async function readOne(card) {
    const id = getYoutubeId(card);
    if (!id || card.dataset.durationReaderAttached === '1') return null;

    const cached = getCachedDuration(id);
    if (cached) {
      setCardDuration(card, cached);
      card.dataset.durationReaderAttached = '1';
      return { id, formatted: cached, fromCache: true };
    }

    card.dataset.durationReaderAttached = '1';
    let host = null, player = null, timer = null;

    try {
      await ensureYTDurationAPI();
      host = document.createElement('div');
      host.style.cssText =
        'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;';
      card.appendChild(host);

      return await new Promise((resolve) => {
        let attempts = 0, done = false;
        const cleanup = () => {
          if (timer) { clearInterval(timer); timer = null; }
          try { player?.destroy?.(); } catch (_) {}
          try { host?.remove?.(); } catch (_) {}
        };
        const finish = (s) => {
          if (done) return;
          done = true;
          const fmt = formatYTCardDuration(s);
          setCachedDuration(id, fmt);
          setCardDuration(card, fmt);
          cleanup();
          resolve({ id, seconds: s, formatted: fmt });
        };
        const poll = () => {
          if (done) return;
          try { const s = player?.getDuration?.() ?? 0; if (s > 0) return finish(s); } catch (_) {}
          if (++attempts >= 60) { done = true; cleanup(); resolve(null); }
        };
        player = new YT.Player(host, {
          videoId: id,
          playerVars: { autoplay: 0, controls: 0, mute: 1, rel: 0, modestbranding: 1 },
          events: {
            onReady: () => { poll(); if (!done) timer = setInterval(poll, 500); },
            onStateChange: (e) => { try { const s = e.target.getDuration(); if (s > 0) finish(s); } catch (_) {} },
            onError: () => { done = true; cleanup(); resolve(null); },
          },
        });
      });
    } catch (err) {
      try { player?.destroy?.(); } catch (_) {}
      try { host?.remove?.(); } catch (_) {}
      try { delete card.dataset.durationReaderAttached; } catch (_) {}
      return null;
    }
  }

  async function mapWithConcurrency(items, limit, worker) {
    const results = new Array(items.length);
    let i = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) { const idx = i++; results[idx] = await worker(items[idx], idx); }
    });
    await Promise.all(runners);
    return results;
  }

  function hydrate(root = document) {
    root.querySelectorAll('.suggested-video').forEach(card => {
      const id = getYoutubeId(card);
      const c = id && getCachedDuration(id);
      if (c) { setCardDuration(card, c); card.dataset.durationReaderAttached = '1'; }
    });
  }

  async function readAll({ concurrency = 3, root = document } = {}) {
    hydrate(root);
    const cards = [...root.querySelectorAll('.suggested-video')]
      .filter(c => getYoutubeId(c) && c.dataset.durationReaderAttached !== '1');
    await mapWithConcurrency(cards, concurrency, readOne);
  }

  function auto({ root = document.body } = {}) {
    if (_started) return;
    _started = true;
    readAll({ root });

    let pending = new Set(), scheduled = false;
    const flush = () => {
      scheduled = false;
      const cards = [...pending].filter(c => c.isConnected && c.dataset.durationReaderAttached !== '1');
      pending.clear();
      if (!cards.length) return;
      hydrate(root);
      const need = cards.filter(c => c.dataset.durationReaderAttached !== '1');
      if (need.length) mapWithConcurrency(need, 3, readOne);
    };
    const mo = new MutationObserver(muts => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches?.('.suggested-video')) pending.add(n);
        n.querySelectorAll?.('.suggested-video').forEach(c => pending.add(c));
      }
      if (!scheduled) { scheduled = true; setTimeout(flush, 300); }
    });
    mo.observe(root, { childList: true, subtree: true });
  }

  window.YTDurations = { readAll, auto, hydrate, getCachedDuration, setCachedDuration };
})();


