import subprocess
import os

def run_command(command, cwd):
    """Executes a shell command in a specified directory."""
    try:
        result = subprocess.Popen(command, cwd=cwd, shell=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
        stdout, stderr = result.communicate()
        if result.returncode == 0:
            print(stdout)
        else:
            print("Error executing %s: %s" % (command, stderr))
    except Exception as e:
        print("Exception occurred: %s" % str(e))

def main():
    # This path is written as per Shalini's project directory. Update it as per your directory
    repo_path = "/Users/shalini/Desktop/Projects/shaman-mirror-builds-only/react_frontend_shaman"
    
    commands = [
        "git reset --hard",
        "git clean -fd",
        "git checkout whitelabel",
        "git pull upstream whitelabel",
        "git reset --hard",
        "git clean -fd",
        "npm run build"
    ]
    
    for cmd in commands:
        print("Executing: %s" % cmd)
        run_command(cmd, repo_path)

if __name__ == "__main__":
    main()