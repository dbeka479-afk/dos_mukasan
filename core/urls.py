# core/urls.py
from django.urls import path
from . import views

app_name = 'core'

urlpatterns = [
    path('',                    views.home,          name='home'),
    path('history/',            views.history,       name='history'),
    path('members/',            views.members_list,  name='members'),
    path('members/<slug:slug>/',views.member_detail, name='member_detail'),
    path('albums/',             views.albums_list,   name='albums'),
    path('albums/<slug:slug>/', views.album_detail,  name='album_detail'),
    path('gallery/',            views.gallery,       name='gallery'),
    path('news/',               views.news_list,     name='news'),
    path('news/<slug:slug>/',   views.news_detail,   name='news_detail'),
    # API
    path('api/song/<int:song_id>/', views.api_song,  name='api_song'),
]