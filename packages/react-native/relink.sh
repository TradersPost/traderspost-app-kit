# The frameworks React Native ships for the Mac have copies where a Mac wants links, and cannot be signed that way.
# This puts the links back. It does nothing on a phone, or once they are right.
for framework in $(find "$PODS_XCFRAMEWORKS_BUILD_DIR/$PRODUCT_NAME" -maxdepth 2 -name '*.framework' 2>/dev/null); do
    cd "$framework"
    if [ ! -d Versions/Current ] || [ -L Versions/Current ]; then
        continue
    fi
    rm -rf Versions/Current
    ln -s A Versions/Current
    for item in *; do
        case "$item" in
            Versions) continue ;;
            *.bundle | *.xcprivacy)
                rm -rf "Versions/A/Resources/$item"
                mv "$item" Versions/A/Resources/
                continue
                ;;
        esac
        if [ -e "Versions/A/$item" ]; then
            rm -rf "$item"
        else
            mv "$item" Versions/A/
        fi
        ln -s "Versions/Current/$item" "$item"
    done
done
