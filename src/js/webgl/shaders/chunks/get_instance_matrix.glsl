mat4 getInstanceMatrix( vec3 p, vec4 q, vec3 s ) {

    mat4 m;

    float x = q.x;
    float y = q.y;
    float z = q.z;
    float w = q.w;

    float x2 = x + x;
    float y2 = y + y;
    float z2 = z + z;

    float xx = x * x2;
    float xy = x * y2;
    float xz = x * z2;

    float yy = y * y2;
    float yz = y * z2;
    float zz = z * z2;

    float wx = w * x2;
    float wy = w * y2;
    float wz = w * z2;

    float sx = s.x;
    float sy = s.y;
    float sz = s.z;

    m[ 0 ][ 0 ] = ( 1. - ( yy + zz ) ) * sx;
    m[ 0 ][ 1 ] = ( xy + wz ) * sx;
    m[ 0 ][ 2 ] = ( xz - wy ) * sx;
    m[ 0 ][ 3 ] = 0.;

    m[ 1 ][ 0 ] = ( xy - wz ) * sy;
    m[ 1 ][ 1 ] = ( 1. - ( xx + zz ) ) * sy;
    m[ 1 ][ 2 ] = ( yz + wx ) * sy;
    m[ 1 ][ 3 ] = 0.;

    m[ 2 ][ 0 ] = ( xz + wy ) * sz;
    m[ 2 ][ 1 ] = ( yz - wx ) * sz;
    m[ 2 ][ 2 ] = ( 1. - ( xx + yy ) ) * sz;
    m[ 2 ][ 3 ] = 0.;

    m[ 3 ][ 0 ] = p.x;
    m[ 3 ][ 1 ] = p.y;
    m[ 3 ][ 2 ] = p.z;
    m[ 3 ][ 3 ] = 1.;

    return m;

}
