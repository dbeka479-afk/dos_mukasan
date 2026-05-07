# core/views.py
from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from .models import Member, Album, Song, Photo, NewsPost


def home(request):
    """Главная страница"""
    context = {
        'featured_photos': Photo.objects.filter(is_featured=True)[:6],
        'latest_news':     NewsPost.objects.filter(is_published=True)[:3],
        'latest_albums':   Album.objects.filter(is_published=True)[:3],
        'members':         Member.objects.filter(is_active=True),
    }
    return render(request, 'core/home.html', context)


def history(request):
    """История группы — хронология"""
    # Берём всех участников отсортированных по дате рождения
    members = Member.objects.all().order_by('birth_date')
    albums  = Album.objects.filter(is_published=True).order_by('year')
    return render(request, 'core/history.html', {
        'members': members,
        'albums':  albums,
    })


def members_list(request):
    """Список всех участников"""
    members = Member.objects.all()
    return render(request, 'core/members.html', {'members': members})


def member_detail(request, slug):
    """Страница конкретного участника"""
    member = get_object_or_404(Member, slug=slug)
    albums = member.albums.filter(is_published=True)
    return render(request, 'core/member_detail.html', {
        'member': member,
        'albums': albums,
    })


def albums_list(request):
    """Список всех альбомов"""
    albums = Album.objects.filter(is_published=True)
    return render(request, 'core/albums.html', {'albums': albums})


def album_detail(request, slug):
    """Страница альбома с треклистом и плеером"""
    album = get_object_or_404(Album, slug=slug, is_published=True)
    songs = album.songs.all()

    # Подготавливаем данные для JS-плеера
    playlist = [
        {
            'id':       song.id,
            'title':    song.title,
            'url':      song.audio_file.url if song.audio_file else None,
            'duration': song.duration_display,
            'number':   song.track_number,
        }
        for song in songs if song.audio_file
    ]

    return render(request, 'core/album_detail.html', {
        'album':    album,
        'songs':    songs,
        'playlist': playlist,  # передаём в <script> как JSON
    })


def gallery(request):
    """Фотогалерея с фильтрацией по категориям"""
    category = request.GET.get('category', '')
    photos   = Photo.objects.all()

    if category:
        photos = photos.filter(category=category)

    return render(request, 'core/gallery.html', {
        'photos':     photos,
        'categories': Photo.CATEGORIES,
        'current':    category,
    })


def news_list(request):
    """Список новостей"""
    posts = NewsPost.objects.filter(is_published=True)
    return render(request, 'core/news.html', {'posts': posts})


def news_detail(request, slug):
    """Детальная страница новости"""
    post = get_object_or_404(NewsPost, slug=slug, is_published=True)
    return render(request, 'core/news_detail.html', {'post': post})


# --- API endpoint для плеера ---
def api_song(request, song_id):
    """Возвращает JSON с данными песни для плеера"""
    song = get_object_or_404(Song, id=song_id)
    if not song.audio_file:
        return JsonResponse({'error': 'no audio'}, status=404)

    return JsonResponse({
        'id':       song.id,
        'title':    song.title,
        'album':    song.album.title,
        'url':      song.audio_file.url,
        'duration': song.duration_display,
        'lyrics':   song.lyrics,
    })