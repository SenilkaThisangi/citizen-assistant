class Solution:

    def encode(self, strs: list[str]) -> str:
        hashed = ""
        for s in strs:
            hashed = hashed + str(len(s)) + "#" + s 
        print(hashed)
        return hashed

    def decode(self, s: str) -> list[str]:
        out = []
        i=0
        while i<len(s):
            print(i)
            out.append(s[i+2:i+int(s[i])+2])
            i = i+ int(s[i]) +2

   
        return out

if __name__ == "__main__":
    solution = Solution()
    result = solution.encode(["we", "say", ":", "yes", "!@#$%^&*()"])
    print(result)

    results =Solution().decode(result)
    print(results)