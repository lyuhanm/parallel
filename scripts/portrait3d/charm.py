"""A small clover pendant on a chain lying along the sweater neckline."""
import numpy as np
from mesh import grid_faces,unit

def necklace(model):
    a=np.linspace(-np.pi,np.pi,97)
    b=np.linspace(0,2*np.pi,9)[:-1]
    v=np.cos(a)
    radial=.054+.004*np.maximum(0,v)**4
    path=np.stack([np.sin(a)*radial,1.231-.039*np.maximum(v,0)**4,
                   -.013+np.cos(a)*(radial+.002)],1)
    normal=np.stack([np.sin(a),v*0,np.cos(a)],1)
    tangent=unit(np.gradient(path,axis=0))
    side=unit(np.cross(tangent,normal))
    normal=unit(np.cross(side,tangent))
    offset=normal[:,None,:]*np.cos(b)[None,:,None]+side[:,None,:]*np.sin(b)[None,:,None]
    def add(grid,c):
        yy=grid[...,1].ravel()
        neck=np.clip((yy-1.19)/.061,0,1)
        neck*=neck*(3-2*neck)
        model.add(grid,grid_faces(*grid.shape[:2]),c,{'Chest':1-neck,'Neck':neck})
    add(path[:,None,:]+.00115*offset,np.array([188,159,113])+np.maximum(0,offset[:,:,1:2])*41)
    ph,t=np.meshgrid(np.arange(12)*np.pi/6,np.linspace(0,np.pi,9))
    ball=np.stack([np.sin(t)*np.cos(ph),np.sin(t)*np.sin(ph),np.cos(t)],-1)
    for k in range(5):
        a=k*np.pi*.5+.37
        center=np.array([.0049*np.cos(a),1.183+.0047*np.sin(a),.052-.0017*np.sin(a)]) if k<4 else np.array([0,1.184,.054])
        add(center+ball*[.0054,.0057,.003],np.array([211,196,161]) if k<4 else np.array([190,156,102]))
    add([0,1.190,.049]+ball*[.002,.005,.002],[198,175,119])
    model.hair_end=len(model.parts)
